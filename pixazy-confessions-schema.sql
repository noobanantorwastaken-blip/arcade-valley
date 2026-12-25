-- PIXAZY anonymous confession feed
-- Run this entire file in Supabase SQL Editor.
-- Also enable Authentication > Sign In / Providers > Anonymous Sign-Ins.
-- Public views intentionally omit private author/user IDs.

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

drop policy if exists "Anonymous sessions can submit pending PIXAZY posts" on public.pixazy_posts;
create policy "Anonymous sessions can submit pending PIXAZY posts" on public.pixazy_posts
for insert to authenticated with check (auth.uid() = author_id and status = 'pending');

drop policy if exists "React to approved PIXAZY posts" on public.pixazy_reactions;
create policy "React to approved PIXAZY posts" on public.pixazy_reactions
for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));

drop policy if exists "Submit pending PIXAZY replies" on public.pixazy_comments;
create policy "Submit pending PIXAZY replies" on public.pixazy_comments
for insert to authenticated with check (auth.uid() = author_id and status = 'pending' and exists(select 1 from public.pixazy_posts p where p.id = post_id and p.status = 'approved'));

create or replace view public.pixazy_public_posts with (security_barrier=true) as
select id, body, category, created_at from public.pixazy_posts where status = 'approved';

create or replace view public.pixazy_public_reactions with (security_barrier=true) as
select r.post_id, r.kind, count(*)::integer as count
from public.pixazy_reactions r
join public.pixazy_posts p on p.id = r.post_id
where p.status = 'approved'
group by r.post_id, r.kind;

create or replace view public.pixazy_public_comments with (security_barrier=true) as
select c.post_id, c.body, c.created_at
from public.pixazy_comments c
join public.pixazy_posts p on p.id = c.post_id
where c.status = 'approved' and p.status = 'approved';

create or replace function public.toggle_pixazy_reaction(p_post_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Anonymous session required'; end if;
  if p_kind not in ('like','laugh') then raise exception 'Invalid reaction'; end if;
  if not exists(select 1 from public.pixazy_posts where id=p_post_id and status='approved') then
    raise exception 'Post is unavailable';
  end if;
  if exists(select 1 from public.pixazy_reactions where post_id=p_post_id and user_id=auth.uid() and kind=p_kind) then
    delete from public.pixazy_reactions where post_id=p_post_id and user_id=auth.uid() and kind=p_kind;
  else
    insert into public.pixazy_reactions(post_id,user_id,kind) values(p_post_id,auth.uid(),p_kind);
  end if;
end;
$$;

revoke all on public.pixazy_posts, public.pixazy_reactions, public.pixazy_comments from anon, authenticated;
grant insert on public.pixazy_posts to authenticated;
grant insert on public.pixazy_comments to authenticated;
grant select on public.pixazy_public_posts, public.pixazy_public_reactions, public.pixazy_public_comments to authenticated;
grant execute on function public.toggle_pixazy_reaction(uuid,text) to authenticated;
