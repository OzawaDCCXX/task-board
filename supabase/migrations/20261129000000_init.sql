-- タスク管理ボードの初期スキーマ
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (key ~ '^[A-Z][A-Z0-9]{1,9}$'),
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#3b4fd8',
  sort_order int not null default 0,
  next_number int not null default 1,
  created_at timestamptz not null default now(),
  unique (owner_id, key)
);

create type public.issue_status as enum ('todo', 'doing', 'review', 'done');

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  number int not null default 0,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 10000),
  status public.issue_status not null default 'todo',
  priority smallint not null default 3 check (priority between 1 and 4),
  assignee text not null default '' check (char_length(assignee) <= 40),
  start_date date,
  due_date date,
  check (start_date is null or due_date is null or start_date <= due_date),
  labels text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, number)
);
create index issues_owner_idx on public.issues (owner_id);
create index issues_project_idx on public.issues (project_id);

-- 課題番号（BAK-12 の 12）をプロジェクトごとに採番する
create function public.assign_issue_number() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.project_id is distinct from old.project_id then
    update public.projects
       set next_number = next_number + 1
     where id = new.project_id and owner_id = new.owner_id
     returning next_number - 1 into new.number;
    if new.number is null then
      raise exception 'project not found';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.assign_issue_number() from public, anon, authenticated;

create trigger issues_number before insert or update on public.issues
  for each row execute function public.assign_issue_number();

-- 行レベルセキュリティ（本人のデータだけ読める・書ける）
alter table public.projects enable row level security;
alter table public.issues enable row level security;

create policy "own projects" on public.projects for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "own issues" on public.issues for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- 初回ログイン時に3つのプロジェクトを自動作成
create function public.seed_default_projects() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.projects (owner_id, key, name, color, sort_order) values
    (new.id, 'BAK', 'バカロク認知', '#c77700', 1),
    (new.id, 'WEB', 'Webアプリ改修', '#0f8a7e', 2),
    (new.id, 'YT',  'YouTube登録者', '#d13438', 3);
  return new;
end $$;
revoke execute on function public.seed_default_projects() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.seed_default_projects();

-- 別タブ・別端末の変更をリアルタイム反映
alter publication supabase_realtime add table public.issues;
