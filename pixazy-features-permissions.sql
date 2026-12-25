-- PIXAZY feature permissions (run after pixazy-schema.sql).
-- Server owners/admins may edit server details and Discovery visibility.
drop policy if exists "Staff can update servers" on public.servers;
create policy "Staff can update servers" on public.servers
for update to authenticated
using (exists (
  select 1 from public.server_members sm
  where sm.server_id = servers.id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin')
))
with check (exists (
  select 1 from public.server_members sm
  where sm.server_id = servers.id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin')
));

-- Only server owners/admins can install or remove bots.
drop policy if exists "Staff can install server bots" on public.server_bots;
create policy "Staff can install server bots" on public.server_bots
for insert to authenticated
with check (
  added_by = auth.uid()
  and exists (
    select 1 from public.server_members sm
    where sm.server_id = server_bots.server_id
      and sm.user_id = auth.uid()
      and sm.role in ('owner', 'admin')
  )
);

drop policy if exists "Staff can remove server bots" on public.server_bots;
create policy "Staff can remove server bots" on public.server_bots
for delete to authenticated
using (exists (
  select 1 from public.server_members sm
  where sm.server_id = server_bots.server_id
    and sm.user_id = auth.uid()
    and sm.role in ('owner', 'admin')
));
