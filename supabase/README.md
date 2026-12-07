# Supabase

The app uses Supabase for sign-in, cloud save and portraits. The live site talks to the project
"DND Saltmarsh Character App" (`srrsipmhznzxrrpkfgfk`); its URL and publishable key are the defaults
in `src/lib/config.ts`.

- `migrations/` holds the schema: the `characters` table, its row-level security, the
  `updated_at` trigger, and the private `portraits` bucket with its policies.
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

Anyone with the site's address can create an account. To stop new sign-ups, turn off
**Allow new users to sign up** on the same page.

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

Make test accounts on the local stack only, never on the live project.

Other commands: `npx supabase stop`, `npx supabase db reset` (wipes local data and reapplies the
migrations), `npx supabase migration new <name>` (for a schema change).

## Changing the schema

Add a new migration file rather than editing the existing one, test it locally with
`npx supabase db reset`, and apply it to the live project only with David's OK.
