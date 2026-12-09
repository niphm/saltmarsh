-- History (docs/HISTORY-PLAN.md): an audit trail a player can add to and read, but not change.
-- character_history: what changed on each character, written by the app (saved on the device first,
-- then sent up, so it works offline). party_history: every change to a group inventory, written here
-- by triggers, with the username of whoever made it.

-- ---------- character history ----------

create table public.character_history (
  -- Made on the device, so sending the same entry twice (a retry) adds it once.
  id uuid primary key,
  -- No foreign key: an entry can arrive before its character does, and stays if the character is deleted.
  character_id uuid not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- When it happened, by the device's clock (entries made offline keep their time).
  at timestamptz not null,
  -- The History tab's filter group: combat, magic, items, rest, edit or journal.
  area text not null check (area in ('combat', 'magic', 'items', 'rest', 'edit', 'journal')),
  -- The headline, e.g. "Cast Magic Missile with a 1st-level slot."
  summary text not null check (length(summary) <= 1000),
  -- [{label, from, to}] as text, e.g. {"label": "1st-level slots left", "from": "4", "to": "3"}.
  changes jsonb not null default '[]'::jsonb check (jsonb_typeof(changes) = 'array' and pg_column_size(changes) < 200000),
  -- When the server got it.
  saved_at timestamptz not null default now()
);

create index character_history_character_at_idx on public.character_history (character_id, at desc);
create index character_history_owner_idx on public.character_history (owner);

alter table public.character_history enable row level security;

create policy "Players read their own history"
  on public.character_history for select to authenticated
  using ((select auth.uid()) = owner);

create policy "Players add to their own history"
  on public.character_history for insert to authenticated
  with check ((select auth.uid()) = owner);

-- No update or delete: history can only grow.
revoke all on public.character_history from anon, authenticated;
grant select, insert on public.character_history to authenticated;

-- ---------- group inventory history ----------

create table public.party_history (
  id bigint generated always as identity primary key,
  party_id uuid not null references public.parties (id) on delete cascade,
  at timestamptz not null default now(),
  -- Who made the change; '' when it was made outside the app (the Supabase dashboard).
  username text not null default '',
  -- add, change or remove (an item), or purse.
  kind text not null check (kind in ('add', 'change', 'remove', 'purse')),
  -- The item's name at the time ('' for the purse).
  item text not null default '',
  -- What changed, {field: [before, after]}: qty, name, consumable, cost, description, or copper.
  changes jsonb not null default '{}'::jsonb
);

create index party_history_party_at_idx on public.party_history (party_id, at desc);

alter table public.party_history enable row level security;

create policy "Members read their party's history"
  on public.party_history for select to authenticated
  using (public.is_party_member(party_id));

-- Only the triggers below write it.
revoke all on public.party_history from anon, authenticated;
grant select on public.party_history to authenticated;

-- The username behind the signed-in player's placeholder address (tidewick@players.invalid -> tidewick).
create function public.history_username()
returns text
language sql
stable
set search_path = ''
as $$
  select split_part(coalesce((select auth.jwt()) ->> 'email', ''), '@', 1);
$$;

create function public.party_item_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ch jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.party_history (party_id, username, kind, item, changes)
    values (new.party_id, public.history_username(), 'add', new.name, jsonb_build_object('qty', jsonb_build_array(null, new.qty)));
    return new;
  elsif tg_op = 'DELETE' then
    -- Not when the whole party is being deleted (its history goes with it).
    if exists (select 1 from public.parties where id = old.party_id) then
      insert into public.party_history (party_id, username, kind, item, changes)
      values (old.party_id, public.history_username(), 'remove', old.name, jsonb_build_object('qty', jsonb_build_array(old.qty, null)));
    end if;
    return old;
  end if;
  if new.qty is distinct from old.qty then ch := ch || jsonb_build_object('qty', jsonb_build_array(old.qty, new.qty)); end if;
  if new.name is distinct from old.name then ch := ch || jsonb_build_object('name', jsonb_build_array(old.name, new.name)); end if;
  if new.consumable is distinct from old.consumable then ch := ch || jsonb_build_object('consumable', jsonb_build_array(old.consumable, new.consumable)); end if;
  if new.cost is distinct from old.cost then ch := ch || jsonb_build_object('cost', jsonb_build_array(old.cost, new.cost)); end if;
  if new.description is distinct from old.description then ch := ch || jsonb_build_object('description', jsonb_build_array(old.description, new.description)); end if;
  if ch <> '{}'::jsonb then
    insert into public.party_history (party_id, username, kind, item, changes)
    values (new.party_id, public.history_username(), 'change', old.name, ch);
  end if;
  return new;
end;
$$;

create trigger party_items_history
  after insert or update or delete on public.party_items
  for each row execute function public.party_item_history();

create function public.party_purse_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.copper is distinct from old.copper then
    insert into public.party_history (party_id, username, kind, changes)
    values (new.id, public.history_username(), 'purse', jsonb_build_object('copper', jsonb_build_array(old.copper, new.copper)));
  end if;
  return new;
end;
$$;

create trigger parties_purse_history
  after update on public.parties
  for each row execute function public.party_purse_history();

revoke all on function public.history_username() from public, anon, authenticated;
revoke all on function public.party_item_history() from public, anon, authenticated;
revoke all on function public.party_purse_history() from public, anon, authenticated;
