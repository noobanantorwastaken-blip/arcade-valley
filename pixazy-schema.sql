-- PIXAZY Supabase foundation. Run once in the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  display_name text,
  avatar_url text,
  bio text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 64),
  slug text not null unique,
  description text not null default '',
  owner_id uuid not null references public.profiles(id) on delete cascade,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.server_members (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','moderator','member')),
  joined_at timestamptz not null default now(),
  primary key(server_id,user_id)
);
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 64),
  topic text not null default '',
  channel_type text not null default 'text' check (channel_type in ('text','voice','announcement')),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_channel_created_idx on public.messages(channel_id,created_at desc);

-- Create a profile row from safe username metadata when an Auth user is created.
create or replace function public.pixazy_create_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, username, display_name)
  values (new.id, new.raw_user_meta_data ->> 'username', coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;
drop trigger if exists pixazy_auth_user_profile on auth.users;
create trigger pixazy_auth_user_profile after insert on auth.users
for each row execute procedure public.pixazy_create_profile();

alter table public.profiles enable row level security;
alter table public.servers enable row level security;
alter table public.server_members enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Profiles are viewable by authenticated users" on public.profiles for select to authenticated using (true);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);

drop policy if exists "Public servers are viewable" on public.servers;
create policy "Public servers are viewable" on public.servers for select to authenticated using (is_public or exists(select 1 from public.server_members sm where sm.server_id=servers.id and sm.user_id=auth.uid()));
drop policy if exists "Authenticated users can create servers" on public.servers;
create policy "Authenticated users can create servers" on public.servers for insert to authenticated with check (owner_id=auth.uid());

drop policy if exists "Members can view membership" on public.server_members;
create policy "Members can view membership" on public.server_members for select to authenticated using (user_id=auth.uid() or exists(select 1 from public.servers s where s.id=server_members.server_id and s.owner_id=auth.uid()));
drop policy if exists "Owners can add members" on public.server_members;
create policy "Owners can add members" on public.server_members for insert to authenticated with check (exists(select 1 from public.servers s where s.id=server_members.server_id and s.owner_id=auth.uid()));

drop policy if exists "Members can view channels" on public.channels;
create policy "Members can view channels" on public.channels for select to authenticated using (exists(select 1 from public.server_members sm where sm.server_id=channels.server_id and sm.user_id=auth.uid()));
drop policy if exists "Members can view messages" on public.messages;
create policy "Members can view messages" on public.messages for select to authenticated using (exists(select 1 from public.channels c join public.server_members sm on sm.server_id=c.server_id where c.id=messages.channel_id and sm.user_id=auth.uid()));
drop policy if exists "Members can send messages as themselves" on public.messages;
create policy "Members can send messages as themselves" on public.messages for insert to authenticated with check (author_id=auth.uid() and exists(select 1 from public.channels c join public.server_members sm on sm.server_id=c.server_id where c.id=messages.channel_id and sm.user_id=auth.uid()));

-- Enable Realtime for chat messages (safe to rerun).
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- PIXAZY economy, Plus entitlement and bot catalogue foundations.
create table if not exists public.orb_wallets(user_id uuid primary key references public.profiles(id) on delete cascade,balance bigint not null default 0 check(balance>=0),updated_at timestamptz not null default now());
create table if not exists public.orb_transactions(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,amount bigint not null check(amount<>0),reason text not null check(char_length(reason) between 2 and 120),created_at timestamptz not null default now());
create table if not exists public.bot_catalog(id uuid primary key default gen_random_uuid(),slug text not null unique,name text not null,description text not null default '',is_enabled boolean not null default true,created_at timestamptz not null default now());
create table if not exists public.server_bots(server_id uuid not null references public.servers(id) on delete cascade,bot_id uuid not null references public.bot_catalog(id) on delete cascade,added_by uuid not null references public.profiles(id) on delete cascade,enabled boolean not null default true,added_at timestamptz not null default now(),primary key(server_id,bot_id));
create table if not exists public.user_entitlements(user_id uuid primary key references public.profiles(id) on delete cascade,plus_active boolean not null default false,plus_expires_at timestamptz,updated_at timestamptz not null default now());
alter table public.orb_wallets enable row level security;alter table public.orb_transactions enable row level security;alter table public.bot_catalog enable row level security;alter table public.server_bots enable row level security;alter table public.user_entitlements enable row level security;
drop policy if exists "Users can view own orb wallet" on public.orb_wallets;create policy "Users can view own orb wallet" on public.orb_wallets for select to authenticated using(user_id=auth.uid());
drop policy if exists "Users can view own orb history" on public.orb_transactions;create policy "Users can view own orb history" on public.orb_transactions for select to authenticated using(user_id=auth.uid());
drop policy if exists "Anyone can view enabled bots" on public.bot_catalog;create policy "Anyone can view enabled bots" on public.bot_catalog for select to authenticated using(is_enabled=true);
drop policy if exists "Server members can view installed bots" on public.server_bots;create policy "Server members can view installed bots" on public.server_bots for select to authenticated using(exists(select 1 from public.server_members sm where sm.server_id=server_bots.server_id and sm.user_id=auth.uid()));
drop policy if exists "Users can view own entitlements" on public.user_entitlements;create policy "Users can view own entitlements" on public.user_entitlements for select to authenticated using(user_id=auth.uid());
-- Deliberately no client writes for wallets, transactions or Plus entitlements. Use trusted Edge Functions.
insert into public.bot_catalog(slug,name,description) values('welcome','Welcome Bot','Greets new members and shares server rules.'),('poll','Poll Bot','Creates quick community polls.'),('helper','Helper Bot','Answers simple FAQs and help commands.') on conflict(slug) do nothing;


-- Atomic server creation: the caller becomes owner and starter channels are created.
create or replace function public.create_pixazy_server(p_name text, p_description text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_server uuid;
  v_slug text;
begin
  if v_user is null then
    raise exception 'You must be signed in to create a server' using errcode = '28000';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 or char_length(trim(p_name)) > 64 then
    raise exception 'Server name must be between 2 and 64 characters' using errcode = '22023';
  end if;
  if char_length(coalesce(p_description, '')) > 160 then
    raise exception 'Description must be 160 characters or fewer' using errcode = '22023';
  end if;

  v_slug := coalesce(nullif(trim(both '-' from regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g')), ''), 'community')
            || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.servers(name, slug, description, owner_id)
  values (trim(p_name), v_slug, coalesce(trim(p_description), ''), v_user)
  returning id into v_server;

  insert into public.server_members(server_id, user_id, role)
  values (v_server, v_user, 'owner');

  insert into public.channels(server_id, name, topic, channel_type, position)
  values
    (v_server, 'general', 'A place to start chatting.', 'text', 0),
    (v_server, 'announcements', 'Important server updates.', 'announcement', 1);

  return v_server;
end;
$$;

revoke all on function public.create_pixazy_server(text, text) from public;
grant execute on function public.create_pixazy_server(text, text) to authenticated;

-- Members can see their server channels; only staff can manage channel rows.
drop policy if exists "Staff can create channels" on public.channels;
create policy "Staff can create channels" on public.channels
for insert to authenticated
with check (exists (
  select 1 from public.server_members sm
  where sm.server_id = channels.server_id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin', 'moderator')
));
drop policy if exists "Staff can update channels" on public.channels;
create policy "Staff can update channels" on public.channels
for update to authenticated
using (exists (
  select 1 from public.server_members sm
  where sm.server_id = channels.server_id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin', 'moderator')
))
with check (exists (
  select 1 from public.server_members sm
  where sm.server_id = channels.server_id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin', 'moderator')
));

-- A profile username must be unique regardless of letter casing.
create unique index if not exists profiles_username_lower_unique on public.profiles (lower(username));

 
-- Join a public community through a trusted database function.
create or replace function public.join_pixazy_server(p_server_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'You must be signed in to join a server' using errcode = '28000';
  end if;
  if not exists(select 1 from public.servers s where s.id=p_server_id and s.is_public=true) then
    raise exception 'This server is not available to join' using errcode = '42501';
  end if;
  insert into public.server_members(server_id,user_id,role)
  values(p_server_id,v_user,'member')
  on conflict(server_id,user_id) do nothing;
  return p_server_id;
end;
$$;
revoke all on function public.join_pixazy_server(uuid) from public;
grant execute on function public.join_pixazy_server(uuid) to authenticated;
