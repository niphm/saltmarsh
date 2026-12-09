# Supabase

The app uses Supabase for sign-in, cloud save and portraits. The live site talks to the project
"DND Saltmarsh Character App" (`srrsipmhznzxrrpkfgfk`); its URL and publishable key are the defaults
in `src/lib/config.ts`.

- `migrations/` holds the schema: the `characters` table, its row-level security, the
  `updated_at` trigger, and the private `portraits` bucket with its policies; the group inventory
  (`parties`, `party_members`, `party_items`); and history (`character_history`, which players can
  add to and read but not change, and `party_history`, written by triggers); and `admins` (logins that can
  open every character, and their test mode). See docs/SPEC.md section 6.
- `config.jsonc` is for the local stack only. It does not change the hosted project.

## How sign-in works

Players sign in with a username and password. Supabase Auth needs an email address, so the app
uses `<username>@players.invalid` behind the scenes (`src/lib/cloud/account.ts`). The `.invalid`
domain is reserved and can never receive mail.

Supabase refuses to send mail to test domains like `.invalid`. Nothing in the app sends mail, but
two dashboard settings must stay this way:

- **Authentication → Sign In / Providers → Email → Confirm email: OFF.** With it on, sign-up
  tries to send a confirmation email and fails.
- **Authentication → Emails: leave the security notification emails off** (password changed,
  email changed and so on; off is the default). They would also try to send mail.

Players can't make their own accounts; the app only signs in. Keep
**Authentication → Sign In / Providers → Allow new users to sign up: OFF**, so nobody can make an
account by calling Supabase directly either.

## Creating a player's login

1. In the dashboard, open **Authentication → Users**, then **Add user → Create new user**.
2. **Email:** the player's username followed by `@players.invalid`, all lowercase, for example
   `marla@players.invalid`. A username is 3 to 24 letters, numbers, dots, dashes or underscores,
   starting with a letter or number.
3. **Password:** choose one, at least 8 characters.
4. Tick **Auto Confirm User**, then **Create user**.
5. Give the player their username (without `@players.invalid`) and password.

This works with sign-ups turned off. To load a character into the new account, see
"Loading a character into an account" below.

## Resetting a player's password

The dashboard's "Send password recovery" button can't work (there's no real email address). Set
a new password in **SQL Editor** instead, then tell the player:

```sql
update auth.users
set encrypted_password = extensions.crypt('their-new-password', extensions.gen_salt('bf')),
    updated_at = now()
where email = 'their-username@players.invalid';
```

Usernames are lowercase. The player's other devices stay signed in until their session next
refreshes, then they're asked to sign in again with the new password.

## Loading a character into an account

Characters made from a player's sheet are saved under `characters/`, one JSON file each. The
folder is gitignored because the repo is public; `npm test` checks the files against the app's
character format. To put one into a player's account, print its SQL and run it in **SQL Editor**:

```
node scripts/character-sql.mjs characters/<file>.json <username>
```

The SQL inserts the character as a row owned by that player, and does nothing if there's no such
login. Running it again replaces that player's copy with the file's. The player sees it the next time the app opens or comes back to the front. A device that has only
the untouched example character drops the example once the account has a character.

## Local stack (for development)

Needs Docker. From the project folder:

```
npx supabase start
```

This runs Supabase on ports 54421 (API) and 54422 (database). These differ from the CLI's
defaults so they don't clash with another local stack. The first start applies the migrations.

Then create `.env.local` in the project folder (it is gitignored) so `npm run dev` uses the
local stack instead of the live project:

```
VITE_SUPABASE_URL=http://127.0.0.1:54421
VITE_SUPABASE_KEY=<the "Publishable" key printed by npx supabase status>
```

Restart the dev server after changing `.env.local`. Delete it (or rename it) to point the dev
server back at the live project. `npm run build` also reads `.env.local`, so never deploy a
build made on a machine that has one; CI builds without it.

Realtime is on in the local stack (`supabase/config.jsonc`) for the group inventory's live updates.

Make test accounts on the local stack only, never on the live project. Sign-ups are off there
too, so make a test login with the local admin API, using the "Secret" key from
`npx supabase status`:

```
curl -X POST http://127.0.0.1:54421/auth/v1/admin/users -H "apikey: <secret key>" -H "Authorization: Bearer <secret key>" -H "Content-Type: application/json" -d '{"email":"tester@players.invalid","password":"<test password>","email_confirm":true}'
```

Other commands: `npx supabase stop`, `npx supabase db reset` (wipes local data and reapplies the
migrations), `npx supabase migration new <name>` (for a schema change).

## The tour recording's login

`scripts/record-tour.mjs` signs in to the local stack as a local-only login, `tour`, which has no
characters (so the app shows the bundled example) and belongs to a local party, "Tour party", so the
Group view has something in it. Each run resets that party's items and purse, removes the login's
characters and history, and adds made-up history from "last session" (all on the local stack only). Its password is `TOUR_PASSWORD` in `.env.local` (next to
`TOUR_USERNAME=tour`). To set it up on a fresh local stack, make the login with the admin API as above
(`tour@players.invalid`), then in `psql`:

```
with p as (insert into public.parties (name, copper) values ('Tour party', 4250) returning id),
m as (insert into public.party_members (party_id, user_id) select p.id, u.id from p, auth.users u where u.email = 'tour@players.invalid' returning party_id)
insert into public.party_items (party_id, name, qty, consumable, cost, description)
select party_id, n, q, c, k, d from m, (values ('Potion of Healing', 3, true, 'bonus', 'Heal 2d4+2.'), ('Rope, 50 ft', 1, false, 'action', '')) v(n,q,c,k,d);
```

Never make this login on the live project.

## The group inventory's party

The group inventory is shared by the members of a party. Players can't join or leave one
themselves: David sets it up in **SQL Editor**. To create the party and add players by username:

```
with p as (insert into public.parties (name) values ('Saltmarsh crew') returning id)
insert into public.party_members (party_id, user_id)
select p.id, u.id from p, auth.users u
where u.email in ('tidewick@players.invalid', 'hestia@players.invalid');
```

To add a player to the existing party later:

```
insert into public.party_members (party_id, user_id)
select p.id, u.id from public.parties p, auth.users u
where p.name = 'Saltmarsh crew' and u.email = 'their-username@players.invalid';
```

Remove a player with `delete from public.party_members where user_id = (select id from auth.users where email = 'their-username@players.invalid');`.
The app picks up a change the next time it opens or comes back to the front.

## Admins

An admin can open, view and change every player's character from the app (docs/SPEC.md 3.19). Only
David's `tidewick` login is one. Add or remove an admin in the SQL editor:

```
insert into public.admins (user_id) select id from auth.users where email = 'their-username@players.invalid';
delete from public.admins where user_id = (select id from auth.users where email = 'their-username@players.invalid');
```

## Changing the schema

Add a new migration file rather than editing the existing one, test it locally with
`npx supabase db reset`, and apply it to the live project only with David's OK.
