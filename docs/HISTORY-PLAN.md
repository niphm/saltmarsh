# History plan

David's second wish list (2026-12-09):

1. A Sign out button at the top right, to the right of the "Saved to cloud" indicator. **Done**: see Status.
2. **History**: an audit history of changes, on a new tab to the right of Journal, grouped by day so it's easy to tell which session a change happened in.

This file is the plan for wish 2. The decisions at the end need David's answer before it is built.

## What the code shows

- **Every change to a character goes through one place.** `apply()` in `src/lib/state/app.svelte.ts` copies the character, runs a rules function on the copy and keeps the old copy for Undo. History can be recorded there for every feature at once, by comparing the old and new copies. No per-feature code is needed, so the "no feature-specific code" rule holds, and anything added to the app later is recorded without extra work.
- **The rules functions already write a readable summary** ("Cast Magic Missile with a 1st-level slot.", "Took 7 damage."). That becomes the entry's headline. Silent changes, such as most edits, get a headline made from what changed.
- **A few changes don't go through `apply()`:** new character, delete character and "Keep as mine". These are recorded where they happen.
- **The group inventory lives in the database** (`party_items`, and the purse in `parties.copper`). Its rows already record who last changed them (`changed_by`), but not what changed or what it was before.
- **Cloud save is last write wins per character.** The whole character document goes up on every save, and a device with unsaved changes overwrites the cloud's copy. That matters for where history is kept (below).

## Proposal

### What is recorded

| Area | Examples of entries |
|---|---|
| Hit points | Damage, healing, temporary hit points, death saves: "Took 7 damage. Hit points 31 → 24." |
| Combat | Combat started and ended, actions used (with the round), Done attacking |
| Spells | Casts and the slot used, concentration started and ended, effects started, ended or run out |
| Resources and slots | Spent, regained, or set by hand: "Sorcery Points 5 → 3" |
| Rests | Short rest (hit dice rolled, hit points gained, recoveries chosen), long rest (what came back) |
| Conditions | Added and removed |
| Items and coins | Used, count changed, added, removed, equipped, unequipped, given to the group, taken from the group; coins added or spent |
| Companions | Hit points, actions, added and removed |
| Journal | Entries written, edited and deleted (which parts changed, with the start of the text) |
| Edits | Every field changed in edit mode: details, abilities, proficiencies, spells, features, actions, items, slot setup, portrait, theme |
| Level up | The wizard's summary, plus each change it made |
| Old tracker | The import, and what it brought over |
| Group inventory | Items added, changed, removed, given and taken, and the purse, with who did it |

Not recorded: switching characters or tabs, turning edit mode on and off, favourite stars, signing in and out, and cloud save loading a copy from another device (that device recorded the change when it was made).

History starts on the day it goes live. Earlier changes can't be rebuilt.

### What an entry shows

- The time, the headline and the area (for example, "7:42 pm · Spells · Cast Magic Missile with a 1st-level slot.").
- Tap it to see each field that changed, as before → after: "1st-level slots left 4 → 3", "Concentrating on: nothing → Bless".
- Names are saved as text when the entry is made, so an entry still reads correctly after a spell or item is renamed or deleted.
- Long text (notes, journal parts) shows that it changed, with its first 200 or so characters.

### Undo

Undo is recorded too. The undone entry stays in the list, struck through and marked "Undone", so the history shows what really happened. It isn't hidden or removed.

### Where it's kept

**Option A (recommended): new history tables in Supabase.** This needs David's OK, because it changes the live project.

- **`character_history`**: one row per entry (character, player, time, area, headline, changes).
- **Append-only**: a player can add entries and read their own characters' entries. Nobody can change or delete them from the app.
- **Works offline**: entries are saved on the device first and go up with cloud save, just as changes do now.
- **Survives an overwrite**: when a device with an older copy overwrites a character, that's exactly when you'd want to see what happened. Because history isn't inside the character document, it isn't lost with it.
- **Group inventory**: a database trigger writes a `party_history` row for every item and purse change on the server, with the player's username. It is complete even for changes made from a device still running an older version of the app. Party members can read it; nobody can change it.
- **Size**: roughly 100 entries a session for each player, so about 25,000 rows a year for five players, around 10–15 MB. The free plan allows 500 MB.

**Option B: inside each character's saved data.** No database change, but:

- The whole history is uploaded on every tap, and it grows every session. It would need a cap, such as the last 2,000 entries.
- It is lost whenever another device's copy of the character wins.
- There is no group inventory history, because other players' changes aren't in your character.

### The History tab

- A new tab after Journal.
- A **Mine | Group** switch, as on the Inventory tab.
- **Grouped by day, newest first.** Each day's heading reads like "Thursday 3 December", with the number of changes and the time span (for example, "7:05 pm – 11:40 pm"). Today is open and older days are folded, so tap a day to open it.
- **A day runs until 4 am**, so a session that goes past midnight stays in one group.
- **Filters:** All, Combat & HP, Spells & resources, Items & coins, Edits, Journal. Plus a search box.
- It shows the last 30 days to begin with, and **Show older** loads more.
- The tab is read-only: there is no editing or deleting.

## Phases

- **H1, character history:**
  - The rules: comparing two copies, labels, areas, the day grouping, and the Undo pairing, all unit-tested.
  - Recording in app state, plus the queue on the device.
  - The `character_history` table: built and tested on the local stack, then applied to the live project with David's OK.
  - The History tab, with Mine only.
- **H2, group history:** the `party_history` table and trigger, and the Group side of the tab.

They can ship together. H2 is separate only so the database changes can be checked one at a time.

## Decisions for David

1. **Where history is kept:** Option A (new tables in the live Supabase project) or Option B (inside each character).
2. **Defaults to confirm or change:**
   - Undone changes are shown struck through, not removed.
   - A day runs until 4 am.
   - Everything is kept, with no expiry.
   - Each player sees only their own characters' history, plus the group's. David can see everyone's in the Supabase dashboard.

## Status

- 2026-12-09: Wish 1 is done. Sign out sits at the right of the save indicator: at the end of the top line on a phone, and next to the indicator on desktop. It now always asks first, because signing out removes the characters from the device and needs the password to sign back in. The Sheet tab's Account section still has it too.
- Wish 2 is waiting on the decisions above.
