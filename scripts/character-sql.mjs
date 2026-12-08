// Prints the SQL that puts a character into a player's account (paste it into the Supabase SQL Editor).
// Usage: node scripts/character-sql.mjs characters/<file>.json <username>
import { readFileSync } from 'node:fs';

const [file, username] = process.argv.slice(2);
if (!file || !username) {
  console.error('Usage: node scripts/character-sql.mjs characters/<file>.json <username>');
  process.exit(1);
}
const doc = JSON.parse(readFileSync(file, 'utf8'));
if (!doc.id || !doc.name) throw new Error(`${file} has no id or name`);
const json = JSON.stringify(doc);
// Dollar quoting keeps the JSON exactly as it is (no escaping of apostrophes).
if (json.includes('$character$')) throw new Error('The character text contains $character$; quote it another way.');
const email = `${username.trim().toLowerCase()}@players.invalid`;

console.log(`-- ${doc.name} for ${email}. Inserts nothing if there's no such login.
insert into public.characters (id, owner, name, data)
select (c.doc->>'id')::uuid, u.id, c.doc->>'name', c.doc
from auth.users u, (select $character$${json}$character$::jsonb as doc) c
where u.email = '${email.replace(/'/g, "''")}'
on conflict (id) do update set data = excluded.data, name = excluded.name
  where public.characters.owner = excluded.owner
returning name, owner;`);
