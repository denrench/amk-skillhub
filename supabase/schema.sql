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
-- Функция handle_new_user и её триггер — в разделе 4 (ей нужны таблицы пространств).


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
-- ---------- 4. Пространства: колледжи и преподаватели ----------
-- Пространство заводит колледж или частный преподаватель. В нём группы с кодами
-- вступления; студенты вступают по коду, преподаватели — по одноразовому приглашению.
-- Каждый видит только своих: преподаватель — студентов своих пространств, студент — себя.
-- Всё, что меняет данные, идёт через функции ниже (клиент напрямую не пишет).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 80),
  kind       text not null default 'tutor' check (kind in ('college', 'tutor')),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_groups (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 40),
  specialty    text not null default 'it'
               check (specialty in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic')),
  join_code    text not null unique,
  is_open      boolean not null default true,
  created_at   timestamptz not null default now()
);
create index if not exists workspace_groups_ws_idx on public.workspace_groups (workspace_id);

create table if not exists public.memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null check (role in ('owner', 'teacher', 'student')),
  group_id     uuid references public.workspace_groups (id) on delete set null,
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships (user_id);
create index if not exists memberships_group_idx on public.memberships (group_id);

-- Одноразовые приглашения преподавателей в пространство (хранится только хэш кода)
create table if not exists private.staff_invites (
  code_hash    text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '14 days',
  used_by      uuid references auth.users (id) on delete set null,
  used_at      timestamptz
);
alter table private.staff_invites enable row level security;
revoke all on private.staff_invites from public, anon, authenticated;

create or replace function private.invite_hash(code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(btrim(coalesce(code, ''))), 'UTF8')), 'hex');
$$;

-- Случайный код без похожих символов (0/O, 1/I/L)
create or replace function private.random_code(len int) returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  out text := '';
begin
  for i in 0 .. len - 1 loop
    out := out || substr(alphabet, 1 + (get_byte(bytes, i) % 31), 1);
  end loop;
  return out;
end $$;

-- ---------- 4.1 Проверки доступа (security definer — без рекурсии RLS) ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

create or replace function public.is_member_of(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where workspace_id = ws and user_id = (select auth.uid()));
$$;

create or replace function public.is_staff_of(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships
                 where workspace_id = ws and user_id = (select auth.uid()) and role in ('owner', 'teacher'));
$$;

-- Можно ли текущему пользователю видеть профиль и работы target
create or replace function public.can_view_user(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select target = (select auth.uid())
      or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
      or exists (
        select 1
          from public.memberships me
          join public.memberships them on them.workspace_id = me.workspace_id
         where me.user_id = (select auth.uid()) and me.role in ('owner', 'teacher')
           and them.user_id = target
      );
$$;

revoke all on function public.is_admin(), public.is_member_of(uuid), public.is_staff_of(uuid),
  public.can_view_user(uuid) from public, anon;
grant execute on function public.is_admin(), public.is_member_of(uuid), public.is_staff_of(uuid),
  public.can_view_user(uuid) to authenticated;

-- ---------- 4.2 Политики чтения ----------
alter table public.workspaces enable row level security;
alter table public.workspace_groups enable row level security;
alter table public.memberships enable row level security;

drop policy if exists "workspaces: members read" on public.workspaces;
create policy "workspaces: members read" on public.workspaces
  for select to authenticated using (public.is_member_of(id) or public.is_admin());

drop policy if exists "workspaces: owner renames" on public.workspaces;
create policy "workspaces: owner renames" on public.workspaces
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Преподаватель видит все группы пространства, студент — только свою
drop policy if exists "groups: read" on public.workspace_groups;
create policy "groups: read" on public.workspace_groups
  for select to authenticated using (
    public.is_staff_of(workspace_id) or public.is_admin()
    or id in (select m.group_id from public.memberships m where m.user_id = (select auth.uid()))
  );

drop policy if exists "memberships: read" on public.memberships;
create policy "memberships: read" on public.memberships
  for select to authenticated using (
    user_id = (select auth.uid()) or public.is_staff_of(workspace_id) or public.is_admin()
  );

-- Преподаватель может убрать студента; студент может выйти сам
drop policy if exists "memberships: remove student" on public.memberships;
create policy "memberships: remove student" on public.memberships
  for delete to authenticated using (
    role = 'student' and (user_id = (select auth.uid()) or public.is_staff_of(workspace_id))
  );

revoke all on public.workspaces, public.workspace_groups, public.memberships from anon;
grant select on public.workspaces, public.workspace_groups, public.memberships to authenticated;
grant update (name) on public.workspaces to authenticated;
grant delete on public.memberships to authenticated;

drop policy if exists "profiles: shared read" on public.profiles;
create policy "profiles: shared read" on public.profiles
  for select to authenticated using (public.can_view_user(id));

drop policy if exists "progress: staff read" on public.lesson_progress;
create policy "progress: staff read" on public.lesson_progress
  for select to authenticated using (public.can_view_user(user_id));

-- ---------- 4.3 Действия (вызываются с сайта) ----------
-- Создать пространство: становишься его владельцем и преподавателем
create or replace function public.create_workspace(p_name text, p_kind text default 'tutor') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ws  uuid;
begin
  if uid is null then raise exception 'Войдите в аккаунт'; end if;
  if (select count(*) from public.workspaces where owner_id = uid) >= 5 then
    raise exception 'Можно создать не больше 5 пространств';
  end if;
  insert into public.workspaces (name, kind, owner_id)
  values (btrim(p_name), case when p_kind = 'college' then 'college' else 'tutor' end, uid)
  returning id into ws;
  insert into public.memberships (workspace_id, user_id, role) values (ws, uid, 'owner');
  update public.profiles set role = 'teacher' where id = uid and role = 'student';
  return ws;
end $$;

-- Создать группу; возвращает её код вступления
create or replace function public.create_group(p_workspace uuid, p_name text, p_specialty text default 'it')
returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text;
begin
  if not public.is_staff_of(p_workspace) then raise exception 'Нет доступа к этому пространству'; end if;
  if (select count(*) from public.workspace_groups where workspace_id = p_workspace) >= 100 then
    raise exception 'В пространстве уже 100 групп';
  end if;
  loop
    code := private.random_code(6);
    exit when not exists (select 1 from public.workspace_groups where join_code = code);
  end loop;
  insert into public.workspace_groups (workspace_id, name, specialty, join_code)
  values (p_workspace, btrim(p_name),
          case when p_specialty in ('it', 'graphic_design', 'autoelectric', 'hvac', 'automechanic')
               then p_specialty else 'it' end,
          code);
  return code;
end $$;

-- Новый код группы (старый перестаёт работать) и открыть/закрыть набор
create or replace function public.reset_group_code(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ws   uuid;
  code text;
begin
  select workspace_id into ws from public.workspace_groups where id = p_group;
  if ws is null or not public.is_staff_of(ws) then raise exception 'Нет доступа к этой группе'; end if;
  loop
    code := private.random_code(6);
    exit when not exists (select 1 from public.workspace_groups where join_code = code);
  end loop;
  update public.workspace_groups set join_code = code where id = p_group;
  return code;
end $$;

create or replace function public.set_group_open(p_group uuid, p_open boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  select workspace_id into ws from public.workspace_groups where id = p_group;
  if ws is null or not public.is_staff_of(ws) then raise exception 'Нет доступа к этой группе'; end if;
  update public.workspace_groups set is_open = coalesce(p_open, true) where id = p_group;
end $$;

-- Что за группа по коду — для формы регистрации (без входа). Неверный код — пауза.
create or replace function public.group_preview(p_code text)
returns table (workspace_name text, group_name text, specialty text)
language plpgsql security definer set search_path = '' as $$
begin
  return query
    select w.name, g.name, g.specialty
      from public.workspace_groups g join public.workspaces w on w.id = g.workspace_id
     where g.join_code = upper(btrim(coalesce(p_code, ''))) and g.is_open;
  if not found then perform pg_sleep(1); end if;
end $$;

-- Вступление студента в группу (общая часть для сайта и регистрации)
create or replace function private.join_group_as(uid uuid, p_code text)
returns table (workspace_name text, group_name text)
language plpgsql security definer set search_path = '' as $$
declare
  g    record;
  mine text;
begin
  select gr.id, gr.workspace_id, gr.name, gr.specialty, w.name as ws_name into g
    from public.workspace_groups gr join public.workspaces w on w.id = gr.workspace_id
   where gr.join_code = upper(btrim(coalesce(p_code, ''))) and gr.is_open;
  if not found then
    perform pg_sleep(1);
    raise exception 'Код группы неверный или набор в группу закрыт';
  end if;
  select role into mine from public.memberships where workspace_id = g.workspace_id and user_id = uid;
  if mine in ('owner', 'teacher') then
    raise exception 'Вы преподаватель в этом пространстве — вступать студентом не нужно';
  end if;
  insert into public.memberships (workspace_id, user_id, role, group_id)
  values (g.workspace_id, uid, 'student', g.id)
  on conflict (workspace_id, user_id) do update set group_id = excluded.group_id;
  update public.profiles set specialty_slug = g.specialty, group_name = left(g.name, 40) where id = uid;
  return query select g.ws_name, g.name;
end $$;

create or replace function public.join_group(p_code text)
returns table (workspace_name text, group_name text)
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Войдите в аккаунт'; end if;
  return query select * from private.join_group_as((select auth.uid()), p_code);
end $$;

-- Пригласить преподавателя (только владелец). Код показывается один раз.
create or replace function public.create_staff_invite(p_workspace uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text := 'T-' || private.random_code(5) || '-' || private.random_code(5) || '-' || private.random_code(5);
begin
  if not exists (select 1 from public.memberships
                 where workspace_id = p_workspace and user_id = (select auth.uid()) and role = 'owner') then
    raise exception 'Приглашать преподавателей может только владелец пространства';
  end if;
  insert into private.staff_invites (code_hash, workspace_id, created_by)
  values (private.invite_hash(code), p_workspace, (select auth.uid()));
  return code;
end $$;

create or replace function public.accept_staff_invite(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  ws  uuid;
begin
  if uid is null then raise exception 'Войдите в аккаунт'; end if;
  update private.staff_invites
     set used_by = uid, used_at = now()
   where code_hash = private.invite_hash(p_code) and used_by is null and expires_at > now()
  returning workspace_id into ws;
  if ws is null then
    perform pg_sleep(1);
    raise exception 'Приглашение неверное, уже использовано или просрочено';
  end if;
  insert into public.memberships (workspace_id, user_id, role)
  values (ws, uid, 'teacher')
  on conflict (workspace_id, user_id) do update
    set role = case when public.memberships.role = 'owner' then 'owner' else 'teacher' end, group_id = null;
  update public.profiles set role = 'teacher' where id = uid and role = 'student';
  return (select name from public.workspaces where id = ws);
end $$;

revoke all on function public.create_workspace(text, text), public.create_group(uuid, text, text),
  public.reset_group_code(uuid), public.set_group_open(uuid, boolean), public.join_group(text),
  public.create_staff_invite(uuid), public.accept_staff_invite(text), public.group_preview(text)
  from public, anon;
grant execute on function public.create_workspace(text, text), public.create_group(uuid, text, text),
  public.reset_group_code(uuid), public.set_group_open(uuid, boolean), public.join_group(text),
  public.create_staff_invite(uuid), public.accept_staff_invite(text), public.group_preview(text)
  to authenticated;
grant execute on function public.group_preview(text) to anon;
revoke all on function private.join_group_as(uuid, text), private.random_code(int), private.invite_hash(text)
  from public, anon, authenticated;

-- Профиль создаётся при регистрации: студент (можно сразу с кодом группы) или преподаватель
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  spec    text  := coalesce(nullif(meta->>'specialty_slug', ''), 'it');
  teacher boolean := coalesce(meta->>'account_type', '') = 'teacher';  -- coalesce: иначе NULL и «not teacher» тоже NULL
  code    text  := nullif(btrim(coalesce(meta->>'join_code', '')), '');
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
    case when teacher then 'teacher' else 'student' end,
    spec,
    case when teacher then null else nullif(left(btrim(coalesce(meta->>'group_name', '')), 40), '') end,
    case when teacher then null
         else 'KZ-AMK-' || to_char(now(), 'YYYY') || '-' || nextval('public.student_number_seq') end
  );

  -- Код группы из формы: вступаем сразу. Неверный код не мешает регистрации.
  if code is not null and not teacher then
    begin
      perform private.join_group_as(new.id, code);
    exception when others then null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------- 5. Уборка старых схем (для базы, где файл уже запускался) ----------
-- Повторный запуск безопасен.
drop policy if exists "progress: teachers read" on public.lesson_progress;
drop policy if exists "progress: reviewers read" on public.lesson_progress;
drop policy if exists "profiles: reviewers read" on public.profiles;
drop function if exists public.is_teacher();
drop function if exists public.is_reviewer();
drop function if exists public.check_teacher_code(text);
drop function if exists public.claim_reviewer_invite(text);
drop function if exists public.reviewer_invite_valid(text);
drop function if exists private.new_reviewer_invite();
drop table if exists private.reviewer_invites;
drop table if exists private.teacher_codes;
drop function if exists private.teacher_code_hash(text);
-- Бывшие «проверяющие» становятся преподавателями (без пространства — создадут своё)
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'teacher' where role = 'reviewer';
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'teacher', 'admin'));
alter table public.profiles drop column if exists department;


-- ---------- 6. Лимит запросов к ИИ (Edge Function ai-mentor) ----------
-- Счётчик запросов на пользователя в сутки. Клиент таблицу не видит и не пишет:
-- её меняет только функция ai_take, которую вызывает Edge Function с service_role.
create table if not exists private.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('mentor', 'evaluate')),
  count int not null default 0,
  primary key (user_id, day, kind)
);
alter table private.ai_usage enable row level security;

create or replace function public.ai_take(p_user uuid, p_limit int, p_kind text)
returns boolean language plpgsql security definer set search_path = public, private as $$
declare n int;
begin
  insert into private.ai_usage as u (user_id, day, kind, count)
  values (p_user, (now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = u.count + 1
  returning u.count into n;
  -- Проверок практики меньше, чем вопросов наставнику: треть общего лимита
  return n <= case when p_kind = 'evaluate' then greatest(10, p_limit / 3) else p_limit end;
end $$;
revoke all on function public.ai_take(uuid, int, text) from public, anon, authenticated;
grant execute on function public.ai_take(uuid, int, text) to service_role;
