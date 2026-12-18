-- =====================================================================
-- AMK SkillHub · аккаунты на Supabase
-- Выполнить один раз: Supabase → SQL Editor → New query → вставить → Run.
-- Повторный запуск безопасен (create if not exists / or replace).
-- =====================================================================

-- ---------- 1. Профили ----------
create sequence if not exists public.student_number_seq start 10001;

create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text not null,
  last_name      text not null check (char_length(last_name)  between 1 and 40),
  first_name     text not null check (char_length(first_name) between 1 and 40),
  middle_name    text          check (middle_name is null or char_length(middle_name) <= 40),
  role           text not null default 'student' check (role in ('student', 'reviewer', 'admin')),
  specialty_slug text not null default 'it'
                 check (specialty_slug in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic')),
  group_name     text check (group_name is null or char_length(group_name) <= 40),
  student_number text unique,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Каждый видит только свой профиль
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

-- …и меняет только свой профиль
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Роль, почту и номер студента пользователь сам менять не может — только эти поля:
revoke update on public.profiles from authenticated, anon;
grant update (last_name, first_name, middle_name, specialty_slug, group_name)
  on public.profiles to authenticated;
-- Вставку делает только триггер регистрации (ниже), не клиент.
revoke insert, delete on public.profiles from authenticated, anon;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- 2. Профиль создаётся при регистрации ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  spec  text := coalesce(nullif(meta->>'specialty_slug', ''), 'it');
begin
  if spec not in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic') then
    spec := 'it';
  end if;

  insert into public.profiles (id, email, last_name, first_name, middle_name, role,
                               specialty_slug, group_name, student_number)
  values (
    new.id,
    new.email,
    left(btrim(coalesce(nullif(meta->>'last_name', ''), '—')), 40),
    left(btrim(coalesce(nullif(meta->>'first_name', ''), '—')), 40),
    nullif(left(btrim(coalesce(meta->>'middle_name', '')), 40), ''),
    'student',
    spec,
    nullif(left(btrim(coalesce(meta->>'group_name', '')), 40), ''),
    'KZ-AMK-' || to_char(now(), 'YYYY') || '-' || nextval('public.student_number_seq')
  );

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------- 3. Прогресс уроков ----------
-- Одна строка на урок: прочитана ли глава учебника и оценка практикума.
-- Сайт хранит то же самое в localStorage и синхронизирует с этой таблицей (js/amk-cloud.js).
create table if not exists public.lesson_progress (
  user_id         uuid not null references auth.users (id) on delete cascade,
  specialty       text not null check (specialty in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic')),
  lesson          int  not null check (lesson between 1 and 60),
  chapter_read    boolean not null default false,
  grade_5         int  check (grade_5 is null or grade_5 between 2 and 5),
  score_100       int  check (score_100 is null or score_100 between 0 and 100),
  title           text check (title is null or char_length(title) <= 200),
  elapsed_seconds int  check (elapsed_seconds is null or elapsed_seconds between 0 and 86400),
  feedback        text check (feedback is null or char_length(feedback) <= 4000),
  answer_text     text check (answer_text is null or char_length(answer_text) <= 20000),
  ai_report       jsonb check (ai_report is null or char_length(ai_report::text) <= 20000),
  updated_at      timestamptz not null default now(),
  primary key (user_id, specialty, lesson)
);

alter table public.lesson_progress enable row level security;

drop policy if exists "progress: read own" on public.lesson_progress;
create policy "progress: read own" on public.lesson_progress
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "progress: insert own" on public.lesson_progress;
create policy "progress: insert own" on public.lesson_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "progress: update own" on public.lesson_progress;
create policy "progress: update own" on public.lesson_progress
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop trigger if exists lesson_progress_touch on public.lesson_progress;
create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function public.touch_updated_at();

grant select, insert, update on public.lesson_progress to authenticated;
revoke all on public.lesson_progress from anon;

-- Для базы, где таблица уже была создана раньше
alter table public.lesson_progress add column if not exists answer_text text
  check (answer_text is null or char_length(answer_text) <= 20000);
alter table public.lesson_progress add column if not exists ai_report jsonb
  check (ai_report is null or char_length(ai_report::text) <= 20000);

-- ---------- 4. Журнал проверок ИИ (только чтение) ----------
-- Роль reviewer нельзя выбрать при регистрации. Её выдаёт владелец сайта вручную:
--   update public.profiles set role = 'reviewer' where email = 'почта@проверяющего';
-- Проверяющий только смотрит работы и оценки ИИ — менять их он не может.
create or replace function public.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('reviewer', 'admin')
  );
$$;
revoke all on function public.is_reviewer() from public, anon;
grant execute on function public.is_reviewer() to authenticated;

drop policy if exists "profiles: reviewers read" on public.profiles;
create policy "profiles: reviewers read" on public.profiles
  for select to authenticated using (public.is_reviewer());

drop policy if exists "progress: reviewers read" on public.lesson_progress;
create policy "progress: reviewers read" on public.lesson_progress
  for select to authenticated using (public.is_reviewer());

-- Одноразовые коды приглашения для проверяющих.
-- Создать код (владелец, в SQL Editor):   select private.new_reviewer_invite();
-- Код показывается один раз; в базе хранится только его хэш. Код срабатывает
-- один раз и только 14 дней. Отозвать все неиспользованные коды:
--   delete from private.reviewer_invites where used_by is null;
-- Забрать доступ у проверяющего:
--   update public.profiles set role = 'student' where email = 'почта';
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.reviewer_invites (
  code_hash  text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by    uuid references auth.users (id) on delete set null,
  used_at    timestamptz
);
revoke all on private.reviewer_invites from public, anon, authenticated;
alter table private.reviewer_invites enable row level security;  -- доступ только через функции ниже

create or replace function private.invite_hash(code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(btrim(coalesce(code, ''))), 'UTF8')), 'hex');
$$;

create or replace function private.new_reviewer_invite() returns text
language plpgsql set search_path = '' as $$
declare
  raw  text := upper(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
  code text := 'AMK-' || substr(raw, 1, 5) || '-' || substr(raw, 6, 5) || '-' || substr(raw, 11, 5) || '-' || substr(raw, 16, 5);
begin
  insert into private.reviewer_invites (code_hash) values (private.invite_hash(code));
  return code;
end $$;
revoke all on function private.new_reviewer_invite() from public, anon, authenticated;

-- Вызывает сам проверяющий на странице review.html после входа в аккаунт
create or replace function public.claim_reviewer_invite(code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  hit text;
begin
  if uid is null or char_length(coalesce(code, '')) > 64 then return false; end if;
  update private.reviewer_invites
     set used_by = uid, used_at = now()
   where code_hash = private.invite_hash(code) and used_by is null and expires_at > now()
  returning code_hash into hit;
  if hit is null then
    perform pg_sleep(1);  -- замедляем подбор кодов
    return false;
  end if;
  update public.profiles set role = 'reviewer' where id = uid and role = 'student';
  return true;
end $$;
revoke all on function public.claim_reviewer_invite(text) from public, anon;
grant execute on function public.claim_reviewer_invite(text) to authenticated;

-- Проверка кода в форме регистрации (до создания аккаунта). Код не тратится.
create or replace function public.reviewer_invite_valid(code text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(coalesce(code, '')) between 8 and 64 and exists (
    select 1 from private.reviewer_invites
    where code_hash = private.invite_hash(code) and used_by is null and expires_at > now()
  ) then return true; end if;
  perform pg_sleep(1);  -- замедляем подбор кодов
  return false;
end $$;
revoke all on function public.reviewer_invite_valid(text) from public;
grant execute on function public.reviewer_invite_valid(text) to anon, authenticated;

-- Регистрация с кодом приглашения: код тратится, аккаунт сразу получает роль reviewer.
-- Неверный код — обычный студент (сайт проверяет код заранее).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  spec  text := coalesce(nullif(meta->>'specialty_slug', ''), 'it');
  code  text := nullif(btrim(coalesce(meta->>'reviewer_code', '')), '');
  hit   text;
begin
  if spec not in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic') then
    spec := 'it';
  end if;

  if code is not null and char_length(code) <= 64 then
    update private.reviewer_invites
       set used_by = new.id, used_at = now()
     where code_hash = private.invite_hash(code) and used_by is null and expires_at > now()
    returning code_hash into hit;
  end if;

  insert into public.profiles (id, email, last_name, first_name, middle_name, role,
                               specialty_slug, group_name, student_number)
  values (
    new.id,
    new.email,
    left(btrim(coalesce(nullif(meta->>'last_name', ''), '—')), 40),
    left(btrim(coalesce(nullif(meta->>'first_name', ''), '—')), 40),
    nullif(left(btrim(coalesce(meta->>'middle_name', '')), 40), ''),
    case when hit is not null then 'reviewer' else 'student' end,
    spec,
    case when hit is not null then null else nullif(left(btrim(coalesce(meta->>'group_name', '')), 40), '') end,
    case when hit is not null then null
         else 'KZ-AMK-' || to_char(now(), 'YYYY') || '-' || nextval('public.student_number_seq') end
  );

  -- Код не храним в метаданных аккаунта
  if code is not null then
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'reviewer_code' where id = new.id;
  end if;
  return new;
end $$;

-- ---------- 5. Уборка: роль преподавателя убрана с сайта ----------
-- Для базы, где схема уже запускалась раньше. Повторный запуск безопасен.
drop policy if exists "progress: teachers read" on public.lesson_progress;
drop function if exists public.is_teacher();
drop function if exists public.check_teacher_code(text);
drop table if exists private.teacher_codes;
drop function if exists private.teacher_code_hash(text);
update public.profiles set role = 'student' where role = 'teacher';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'reviewer', 'admin'));
alter table public.profiles drop column if exists department;
