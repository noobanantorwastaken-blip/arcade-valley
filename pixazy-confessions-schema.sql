-- PIXAZY anonymous confession feed
-- Run this entire file in Supabase SQL Editor.
-- Also enable Authentication > Sign In / Providers > Anonymous Sign-Ins.

create table if not exists public.pixazy_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 8 and 700),
  category text not null default 'Everyday' check (category in ('School','Friendship','Family','Online','Everyday','Other')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists pixazy_posts_public_feed on public.pixazy_posts(status, created_at desc);

create table if not exists public.pixazy_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.pixazy_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like','laugh')),
  created_at timestamptz not null default now(),
  unique(post_id,user_id,kind)
);
create index if not exists pixazy_reactions_post on public.pixazy_reactions(post_id);

create table if not exists public.pixazy_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.pixazy_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 350),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists pixazy_comments_post on public.pixazy_comments(post_id,status,created_at);

alter table public.pixazy_posts enable row level security;
alter table public.pixazy_reactions enable row level security;
alter table public.pixazy_comments enable row level security;

drop policy if exists "Public can read approved PIXAZY posts" on public.pixazy_posts;
create policy "Public can read approved PIXAZY posts" on public.pixazy_posts
for select to authenticated using (status = 'approved');
drop policy if exists "Anonymous sessions can submit pending PIXAZY posts" on public.pixazy_posts;
create policy "Anonymous sessions can submit pending PIXAZY posts" on public.pixazy_posts
for insert to authenticated with check (auth.uid() = author_id and status = 'pending');

drop policy if exists "Read reactions on approved PIXAZY posts" on public.pixazy_reactions;
create policy "Read reactions on approved PIXAZY posts" on public.pixazy_reactions
for select to authenticated using (exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));
drop policy if exists "React to approved PIXAZY posts" on public.pixazy_reactions;
create policy "React to approved PIXAZY posts" on public.pixazy_reactions
for insert to authenticated with check (auth.uid() = user_id and exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));
drop policy if exists "Remove own PIXAZY reactions" on public.pixazy_reactions;
create policy "Remove own PIXAZY reactions" on public.pixazy_reactions
for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Read approved PIXAZY replies" on public.pixazy_comments;
create policy "Read approved PIXAZY replies" on public.pixazy_comments
for select to authenticated using (status = 'approved' and exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));
drop policy if exists "Submit pending PIXAZY replies" on public.pixazy_comments;
create policy "Submit pending PIXAZY replies" on public.pixazy_comments
for insert to authenticated with check (auth.uid() = author_id and status = 'pending' and exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));

grant select, insert on public.pixazy_posts to authenticated;
grant select, insert, delete on public.pixazy_reactions to authenticated;
grant select, insert on public.pixazy_comments to authenticated;
