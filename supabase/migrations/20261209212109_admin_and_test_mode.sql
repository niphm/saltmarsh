-- Admin and test mode (David, 2026-12-09; docs/SPEC.md 3.19).
-- Admin: a login listed in public.admins (only David's "tidewick") can read and edit every player's
-- characters, read every history, add history to any character, and read and add portraits in any
-- folder. It can't delete characters, and no one can move a character to another player. Membership is
-- set here in SQL only.
-- Test mode: an admin's switch. History made while it's on is marked test and only shown in test mode.
-- History entries now also record who made them (made_by), stamped by the server.

-- ---------- admins ----------

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Test mode: history made by this admin is marked test (shown only while test mode is on).
  test_mode boolean not null default false
);

alter table public.admins enable row level security;

create policy "Admins read their own row"
  on public.admins for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Admins switch their own test mode"
  on public.admins for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;
grant update (test_mode) on public.admins to authenticated;

-- Whether the signed-in login is an admin. It reads only the caller's own row, which the policy above allows.
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- David's login is the only admin.
insert into public.admins (user_id)
select id from auth.users where email = 'tidewick@players.invalid'
on conflict do nothing;

-- Every character, with its player's username, for the admin's character list.
create function public.admin_characters()
returns table (id uuid, name text, owner uuid, username text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.owner, split_part(u.email, '@', 1), c.updated_at
  from public.characters c join auth.users u on u.id = c.owner
  where public.is_admin()
  order by c.name;
$$;

revoke all on function public.admin_characters() from public, anon;
grant execute on function public.admin_characters() to authenticated;

-- ---------- characters ----------

create policy "Admins read every character"
  on public.characters for select to authenticated
  using (public.is_admin());

create policy "Admins change every character"
  on public.characters for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- A character always stays with its player: no one can move it to another account from the app.
create function public.characters_keep_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner is distinct from old.owner and (select auth.role()) = 'authenticated' then
    raise exception 'A character can''t be moved to another player' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger characters_keep_owner
  before update on public.characters
  for each row execute function public.characters_keep_owner();

revoke all on function public.characters_keep_owner() from public, anon, authenticated;

-- ---------- portraits ----------

create policy "Admins read every portrait"
  on storage.objects for select to authenticated
  using (bucket_id = 'portraits' and public.is_admin());

create policy "Admins upload portraits for any character"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits' and public.is_admin());

-- ---------- character history ----------

alter table public.character_history
  -- Username of whoever made the entry (the player, or an admin), set by the server.
  add column made_by text not null default '',
  -- Made in test mode: shown only while test mode is on.
  add column test boolean not null default false;

create function public.character_history_stamp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.made_by := public.history_username();
  return new;
end;
$$;

create trigger character_history_stamp
  before insert on public.character_history
  for each row execute function public.character_history_stamp();

revoke all on function public.character_history_stamp() from public, anon, authenticated;

-- Players add only their own entries, and only admins mark entries as test.
drop policy "Players add to their own history" on public.character_history;
create policy "Players add to their own history"
  on public.character_history for insert to authenticated
  with check ((select auth.uid()) = owner and (not test or public.is_admin()));

create policy "Admins read every history"
  on public.character_history for select to authenticated
  using (public.is_admin());

create policy "Admins add history to any character"
  on public.character_history for insert to authenticated
  with check (public.is_admin());

-- ---------- group inventory history ----------

alter table public.party_history add column test boolean not null default false;

-- An admin in test mode: their group changes are marked test.
create function public.history_test()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select test_mode from public.admins where user_id = (select auth.uid())), false);
$$;

revoke all on function public.history_test() from public, anon, authenticated;

create or replace function public.party_item_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ch jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.party_history (party_id, username, kind, item, changes, test)
    values (new.party_id, public.history_username(), 'add', new.name, jsonb_build_object('qty', jsonb_build_array(null, new.qty)), public.history_test());
    return new;
  elsif tg_op = 'DELETE' then
    -- Not when the whole party is being deleted (its history goes with it).
    if exists (select 1 from public.parties where id = old.party_id) then
      insert into public.party_history (party_id, username, kind, item, changes, test)
      values (old.party_id, public.history_username(), 'remove', old.name, jsonb_build_object('qty', jsonb_build_array(old.qty, null)), public.history_test());
    end if;
    return old;
  end if;
  if new.qty is distinct from old.qty then ch := ch || jsonb_build_object('qty', jsonb_build_array(old.qty, new.qty)); end if;
  if new.name is distinct from old.name then ch := ch || jsonb_build_object('name', jsonb_build_array(old.name, new.name)); end if;
  if new.consumable is distinct from old.consumable then ch := ch || jsonb_build_object('consumable', jsonb_build_array(old.consumable, new.consumable)); end if;
  if new.cost is distinct from old.cost then ch := ch || jsonb_build_object('cost', jsonb_build_array(old.cost, new.cost)); end if;
  if new.description is distinct from old.description then ch := ch || jsonb_build_object('description', jsonb_build_array(old.description, new.description)); end if;
  if ch <> '{}'::jsonb then
    insert into public.party_history (party_id, username, kind, item, changes, test)
    values (new.party_id, public.history_username(), 'change', old.name, ch, public.history_test());
  end if;
  return new;
end;
$$;

create or replace function public.party_purse_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.copper is distinct from old.copper then
    insert into public.party_history (party_id, username, kind, changes, test)
    values (new.id, public.history_username(), 'purse', jsonb_build_object('copper', jsonb_build_array(old.copper, new.copper)), public.history_test());
  end if;
  return new;
end;
$$;
