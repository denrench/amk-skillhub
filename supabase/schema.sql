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
  role           text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  specialty_slug text not null default 'it'
                 check (specialty_slug in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic')),
  group_name     text check (group_name is null or char_length(group_name) <= 40),
  department     text check (department is null or char_length(department) <= 80),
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
grant update (last_name, first_name, middle_name, specialty_slug, group_name, department)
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

-- ---------- 2. Служебные коды преподавателей ----------
-- Хранятся только хеши в закрытой схеме: из браузера их не прочитать.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.teacher_codes (
  code_hash  text primary key,
  note       text,
  created_at timestamptz not null default now()
);

create or replace function private.teacher_code_hash(code text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(upper(btrim(coalesce(code, ''))), 'sha256'), 'hex')
$$;

-- Проверка кода из формы регистрации (true / false, сам код не раскрывается)
create or replace function public.check_teacher_code(code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select char_length(btrim(coalesce(code, ''))) >= 6
     and exists (select 1 from private.teacher_codes where code_hash = private.teacher_code_hash(code))
$$;
revoke all on function public.check_teacher_code(text) from public;
grant execute on function public.check_teacher_code(text) to anon, authenticated;

-- ---------- 3. Профиль создаётся при регистрации ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wants_teacher boolean := meta->>'role' = 'teacher';
  is_teacher boolean;
  spec  text := coalesce(nullif(meta->>'specialty_slug', ''), 'it');
begin
  -- Роль преподавателя — только с верным служебным кодом (проверка на сервере, не в браузере)
  is_teacher := wants_teacher and public.check_teacher_code(meta->>'teacher_code');
  if wants_teacher and not is_teacher then
    raise exception 'TEACHER_CODE_INVALID';
  end if;
  if spec not in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic') then
    spec := 'it';
  end if;

  insert into public.profiles (id, email, last_name, first_name, middle_name, role,
                               specialty_slug, group_name, department, student_number)
  values (
    new.id,
    new.email,
    left(btrim(coalesce(nullif(meta->>'last_name', ''), '—')), 40),
    left(btrim(coalesce(nullif(meta->>'first_name', ''), '—')), 40),
    nullif(left(btrim(coalesce(meta->>'middle_name', '')), 40), ''),
    case when is_teacher then 'teacher' else 'student' end,
    spec,
    case when is_teacher then null else nullif(left(btrim(coalesce(meta->>'group_name', '')), 40), '') end,
    case when is_teacher then nullif(left(btrim(coalesce(meta->>'department', '')), 80), '') else null end,
    case when is_teacher then null
         else 'KZ-AMK-' || to_char(now(), 'YYYY') || '-' || nextval('public.student_number_seq') end
  );

  -- Служебный код не храним в метаданных аккаунта
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'teacher_code' where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 4. Служебный код преподавателя ----------
-- Замените КОД на свой (не короче 6 символов) и выполните. Можно добавить несколько.
-- insert into private.teacher_codes (code_hash, note)
-- values (private.teacher_code_hash('КОД'), 'кафедра ...')
-- on conflict do nothing;

-- ---------- 5. Прогресс уроков ----------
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

-- Преподаватель видит прогресс студентов (для журнала). Роль берётся из profiles, а её
-- пользователь сам поменять не может (см. права на update выше).
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('teacher', 'admin'))
$$;
revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

drop policy if exists "progress: teachers read" on public.lesson_progress;
create policy "progress: teachers read" on public.lesson_progress
  for select to authenticated using (public.is_teacher());

drop trigger if exists lesson_progress_touch on public.lesson_progress;
create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function public.touch_updated_at();

grant select, insert, update on public.lesson_progress to authenticated;
revoke all on public.lesson_progress from anon;
