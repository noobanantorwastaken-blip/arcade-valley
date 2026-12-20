-- Arcade Valley Studio cloud saves
-- Run this once in Supabase Dashboard -> SQL Editor.
-- The browser app uses Supabase anonymous auth and the publishable key.
-- Row Level Security ensures each player can edit only their own projects.

create table if not exists public.studio_projects (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  mode text not null check (mode in ('2d', '3d')),
  code text not null default '',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.studio_projects enable row level security;

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.studio_projects to authenticated;
grant select on public.studio_projects to anon;

drop policy if exists "Owners manage their projects" on public.studio_projects;
create policy "Owners manage their projects"
on public.studio_projects
for all
to authenticated
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

drop policy if exists "Anyone can read published projects" on public.studio_projects;
create policy "Anyone can read published projects"
on public.studio_projects
for select
to anon, authenticated
using (is_public = true);

create index if not exists studio_projects_public_updated_idx
on public.studio_projects (updated_at desc)
where is_public = true;

create index if not exists studio_projects_owner_updated_idx
on public.studio_projects (owner_id, updated_at desc);
