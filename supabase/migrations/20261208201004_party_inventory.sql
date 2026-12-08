-- Group inventory (wish list Phase B): the first data players share. A party has members, one shared
-- purse and a list of items. Only members can see or change any of it. David creates the party and
-- adds members with SQL (supabase/README.md); players can't create parties or join one themselves.
-- Characters stay private: nothing here changes who can see a character.

-- ---------- parties and members ----------

create table public.parties (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Group',
  -- The shared purse in copper; the app shows it as gold, silver and copper, like a character's.
  copper bigint not null default 0 check (copper >= 0),
  updated_at timestamptz not null default now()
);

create table public.party_members (
  party_id uuid not null references public.parties (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (party_id, user_id)
);

create index party_members_user_idx on public.party_members (user_id);

-- Membership check for the policies below. Security definer so the policies on party_members don't
-- have to read party_members through its own policy (which would recurse).
create function public.is_party_member(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.party_members m where m.party_id = p and m.user_id = (select auth.uid()));
$$;

revoke all on function public.is_party_member(uuid) from public, anon;
grant execute on function public.is_party_member(uuid) to authenticated;

alter table public.parties enable row level security;
alter table public.party_members enable row level security;

create policy "Members read their party"
  on public.parties for select to authenticated
  using (public.is_party_member(id));

create policy "Members read their party's members"
  on public.party_members for select to authenticated
  using (public.is_party_member(party_id));

-- Supabase grants new tables everything by default; take that back and grant only what's used.
revoke all on public.parties from anon, authenticated;
revoke all on public.party_members from anon, authenticated;
-- Read only. The purse changes through party_coins_change(), so it can't be overwritten with a stale total.
grant select on public.parties to authenticated;
grant select on public.party_members to authenticated;

-- ---------- items ----------

create table public.party_items (
  -- Made on the device, like character ids.
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  qty integer not null default 1 check (qty >= 0),
  consumable boolean not null default false,
  -- What using one takes, as on a character's item (action, bonus, reaction, free, long).
  cost text not null default 'action',
  description text not null default '',
  -- Who changed it last (their username), set by the server.
  changed_by text not null default '',
  updated_at timestamptz not null default now()
);

create index party_items_party_idx on public.party_items (party_id);

alter table public.party_items enable row level security;

create policy "Members read their party's items"
  on public.party_items for select to authenticated
  using (public.is_party_member(party_id));

create policy "Members add items to their party"
  on public.party_items for insert to authenticated
  with check (public.is_party_member(party_id));

create policy "Members change their party's items"
  on public.party_items for update to authenticated
  using (public.is_party_member(party_id))
  with check (public.is_party_member(party_id));

create policy "Members remove their party's items"
  on public.party_items for delete to authenticated
  using (public.is_party_member(party_id));

revoke all on public.party_items from anon, authenticated;
grant select, insert, update, delete on public.party_items to authenticated;

-- The username behind the signed-in player's placeholder address (tidewick@players.invalid -> tidewick).
create function public.party_item_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.changed_by := split_part(coalesce((select auth.jwt()) ->> 'email', ''), '@', 1);
  return new;
end;
$$;

create trigger party_items_stamp
  before insert or update on public.party_items
  for each row execute function public.party_item_stamp();

-- ---------- atomic changes ----------
-- Counts and the purse change by an amount on the server, so two players tapping at once both count.

-- Change an item's count by delta (never below 0). Returns the new count; null if the item is gone or
-- isn't in the caller's party (row-level security hides it).
create function public.party_item_adjust(item uuid, delta integer)
returns integer
language sql
security invoker
set search_path = ''
as $$
  update public.party_items set qty = greatest(0, qty + delta) where id = item returning qty;
$$;

-- Take n of an item, only if that many are there. Returns the item as it was before (so the caller can
-- copy its details), or nothing if there aren't enough (someone else took them first).
create function public.party_item_take(item uuid, n integer)
returns setof public.party_items
language sql
security invoker
set search_path = ''
as $$
  with before as (select * from public.party_items where id = item and qty >= n and n > 0 for update),
  taken as (update public.party_items p set qty = p.qty - n from before where p.id = before.id returning p.id)
  select before.* from before join taken on taken.id = before.id;
$$;

-- Add or spend copper from the party purse. Returns the new total, or raises if the caller isn't a
-- member or there isn't enough.
create function public.party_coins_change(party uuid, delta bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  total bigint;
begin
  if not public.is_party_member(party) then
    raise exception 'Not a member of that party' using errcode = '42501';
  end if;
  update public.parties set copper = copper + delta, updated_at = now()
    where id = party and copper + delta >= 0
    returning copper into total;
  if total is null then
    raise exception 'Not enough coin in the group purse' using errcode = 'P0001';
  end if;
  return total;
end;
$$;

revoke all on function public.party_item_adjust(uuid, integer) from public, anon;
revoke all on function public.party_item_take(uuid, integer) from public, anon;
revoke all on function public.party_coins_change(uuid, bigint) from public, anon;
grant execute on function public.party_item_adjust(uuid, integer) to authenticated;
grant execute on function public.party_item_take(uuid, integer) to authenticated;
grant execute on function public.party_coins_change(uuid, bigint) to authenticated;

-- ---------- live updates ----------
-- Other players' changes arrive while the Group inventory is open (Realtime respects the policies above).
alter publication supabase_realtime add table public.party_items, public.parties;
