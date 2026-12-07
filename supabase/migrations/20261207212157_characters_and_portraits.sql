-- Turnwise cloud save: one JSON document per character, owned by one player, plus a private bucket
-- for portraits. Every player sees only their own rows and files. A party or DM view can be added
-- later with a parties table and extra read policies; nothing here needs to change for that.

-- ---------- characters ----------

create table public.characters (
  -- The character's own id, made on the device, so a character created offline keeps its id.
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Copied from data.name for listing; the document is the source of truth.
  name text not null default '',
  -- The whole character, combat state included, so a refresh mid-fight loses nothing.
  data jsonb not null,
  -- Set by the server on every write (see the trigger below), so device clocks don't matter.
  updated_at timestamptz not null default now()
);

create index characters_owner_idx on public.characters (owner);

alter table public.characters enable row level security;

create policy "Players read their own characters"
  on public.characters for select to authenticated
  using ((select auth.uid()) = owner);

create policy "Players add their own characters"
  on public.characters for insert to authenticated
  with check ((select auth.uid()) = owner);

create policy "Players change their own characters"
  on public.characters for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);

create policy "Players delete their own characters"
  on public.characters for delete to authenticated
  using ((select auth.uid()) = owner);

revoke all on public.characters from anon;
grant select, insert, update, delete on public.characters to authenticated;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger characters_set_updated_at
  before insert or update on public.characters
  for each row execute function public.set_updated_at();

-- ---------- portraits ----------

-- Private bucket. Files live under the owner's user id: <user id>/<character id>/<name>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portraits', 'portraits', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Players read their own portraits"
  on storage.objects for select to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Players upload their own portraits"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Players replace their own portraits"
  on storage.objects for update to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Players delete their own portraits"
  on storage.objects for delete to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);
