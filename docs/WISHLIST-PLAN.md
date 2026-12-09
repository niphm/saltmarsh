# Wish list plan

David's wish list (2026-12-08) and a proposed order for it. David agreed the order and answered Phase A's decisions; see Status at the end. The other decisions need his answers before the phase that uses them starts.

## The wishes

1. Seamless migration from the old app (the vault tracker at niphm.github.io/characters/) to this one.
2. Level up wizard.
3. Video demo for first-time use.
4. Group inventory.
5. Short rest handling for character-specific recoveries (e.g. a level 5 Sorcerer's Sorcerous Restoration).
6. Hit dice: offer them on a short rest and track how many are left.

## What the code shows

- **This app's rests** (`src/lib/rules/rest.ts`): a resource either comes back fully on a short rest, fully on a long rest, or never (`reset: 'short' | 'long' | 'none'`). The short rest toast says "Spend hit dice by healing", but there are no hit dice in the model. SPEC section 8 lists hit dice, death saves and level-up as out of scope; wishes 2 and 6 change that.
- **2024 partial recoveries the model can't express yet:**
  - Rage (Kenpachi) and Channel Divinity (Azrael) regain one use on a short rest and all uses on a long rest. Both are stored as `long` today, so a short rest gives nothing back.
  - Sorcerous Restoration (Hestia, Tidewick) is optional and once per long rest. On a short rest, it regains up to half the Sorcerer level in spent Sorcery Points (2 at level 5).
- **The old app already does things this one doesn't.** Its pages track hit dice (`hitDiceUsed`), death saves, a limit of 2 short rests per long rest, and the Sorcerous Restoration prompt. They also have a journal (`{sessions: [...]}`), electrum and platinum coins, and a Group inventory. So wishes 4, 5 and 6 are what players would lose by switching, along with the journal and death saves, which aren't on the list.
- **The old app shares this app's storage.** The vault decrypts each page into a blob URL created by niphm.github.io, and the frame isn't sandboxed. So the old pages save to niphm.github.io's localStorage, the same storage this app uses. After signing in, this app can read a player's old data straight off their device, with no file to export.
  - Keys per character: `<name>-tracker-level-4-v1`, `-inventory-`, `-attacks-` and `-journal-`. "level-4" is only the key name; the pages are level 5.
  - The group inventory key `tidewick-group-inventory-level-4-v1` is the same for every character.
  - The old Data page's backup file (`{app, storage}`) holds the same keys, which gives a fallback for a different device.
- **The old Group inventory isn't shared.** Each device keeps its own copy in its own localStorage, so the five players' copies may differ.
- **Old tracker state is per character, not generic.** Pips are saved under names chosen by each page (`rageUsed`, `adrenalineUsed`, `sorcery`, `l1`/`l2`/`l3`, `favored`, and so on). An import needs a small mapping table per character from those names to this app's resource ids. That table is data, so the "no feature-specific code" rule holds.

## Proposed order

The milestone that matters is **the day players switch from the old app**. Phases A to C remove what players would lose and bring their data across. D has its own deadline (the next level-up), and E comes last, when the screens have settled.

### Phase A: hit dice and the short rest dialog (wishes 6 and 5)

The smallest and most self-contained phase: character JSON only, no database change.

- **Model:**
  - `hitDice: { die, max, used }` on the character; `max` defaults to the level, `die` comes from the class.
  - Resources gain a short-rest regain amount (all, a number, or none) in place of the plain `reset` flag. Existing data maps across in `normalize()`.
  - Optional recoveries such as Sorcerous Restoration are a resource that refills another resource by a set amount, once per long rest.
- **Short rest dialog** (replaces the one-tap short rest):
  - Hit dice: "3 of 5 d6 left". Spend one at a time: roll in the app, or type the roll from a physical die. Each adds the CON modifier, and hit points update as you go.
  - The optional recoveries that apply, each with a checkbox, e.g. "Sorcerous Restoration: regain 2 Sorcery Points".
  - A list of what comes back on its own (Focus Points, Adrenaline Rush, Rage +1 and so on).
  - One Confirm, which is one Undo.
- **Long rest:** regains all spent hit dice (2024 rule).
- **Data fix:** set Rage and Channel Divinity to regain one use on a short rest, and add Sorcerous Restoration to Hestia and Tidewick. This changes live character data, so: compare md5 first, patch only those fields, and only with David's OK.
- **If David says yes:** death saves (the old app has them) and the 2-short-rests limit.

### Phase B: group inventory (wish 4)

The first data shared between players, so it needs a database change on the live project, and David's OK before it is applied.

- **Tables:**
  - `parties` (with the purse as `copper`), `party_members (party_id, user_id)` and `party_items` (one row per item).
  - Row-level security: only members can read or write.
  - One row per item means two players editing different items never overwrite each other. Quantity changes are atomic increments.
- **Inventory tab:** a Mine | Group switch, as in the old app, plus "Give to group" and "Take" to move items between them. Other players' changes appear live (Supabase Realtime), or on refresh as a fallback.
- **Membership:** David sets it, as with logins. One party: the five current logins.
- This replaces SPEC's "party visibility: private per player"; only the group inventory is shared.

### Phase C: migration from the old app (wish 1)

Needs A (somewhere to put hit dice) and B (somewhere to put the group inventory), plus a decision on the journal.

- **The import:**
  - After sign-in, if the device has old tracker data for that character, a one-time card says "Found your old tracker data on this device. Bring it over?"
  - It shows a preview of what will change: hit points, used resources and slots, hit dice, conditions and concentration, inventory items added or changed (matched by name), coins, and the number of journal entries.
  - Applying it is one step with Undo. A device without the data can import the old Data page's backup file instead.
- **Group inventory:** an import offers to start it from that device's copy only while it is empty (David's device first, decision 9). After that the group inventory is the shared one, and players add to it with Give.
- **Afterwards:** a notice on the old tracker pointing to the new app. That's a change in the old app, so it's David's call and done with him.
- **Timing:** if players switch right after a long rest, most tracker state resets anyway, and the import mostly carries inventory, coins and the journal.

### Phase D: level up wizard (wish 2)

Needs A (hit dice max). It must be ready before the next level-up (5 to 6); it can move ahead of C if that comes first.

- **Steps:** confirm the new level, then hit points (roll the hit die or take the fixed value, plus CON), then the numbers that follow from level, then a checklist for the rest, then review.
- **Numbers from level:** proficiency bonus, hit dice max, and spell slots from the full-caster table (Cleric, Sorcerer). Resources whose maximum scales with level (Sorcery Points and Focus Points equal level; Rage by table) go up automatically, if they carry a scaling rule; otherwise the player edits the number.
- **Checklist:** new features and spells through the existing Add forms, which keeps SPEC's "no rules database". The alternative is to load the 2024 class tables from the SRD 5.2 (CC-BY-4.0, credited in `THIRD_PARTY_NOTICES.md`); see decision 7.
- **Undo:** the whole level-up is one Undo, and nothing changes until Review is confirmed.

### Phase E: video demo (wish 3)

Last, so the video doesn't go stale, and ready before players get the switch-over message.

- **Recording:** a 60 to 90 second captioned walkthrough at phone size, recorded by a Playwright script against the local stack with the example character, so no real player data appears. Re-recording after UI changes is one command.
- **Showing it:** "Watch the 1-minute tour" on first sign-in and in the Sheet tab. Whether it has been seen is remembered per device.
- **Hosting:** in the repo (a few MB on GitHub Pages, MP4 so iPhones play it), or unlisted on YouTube; see decision 8.

## Decisions for David

1. **Short rest limit:** keep the limit of 2 per long rest. *(David, 2026-12-08)*
2. **Hit dice rolls:** the player types in the result of a real roll; the app doesn't roll. *(David)*
3. **Rage and Channel Divinity:** yes, fix them, and add Sorcerous Restoration to Hestia and Tidewick. *(David)*
4. **Death saves:** yes. *(David)*
5. **Journal:** yes, bring it across, as a Journal tab. *(David, 2026-12-08)*
6. **Coins:** players can add or spend electrum and platinum, but the purse shows gold, silver and copper; they convert to gold automatically (1 pp = 10 gp, 1 ep = 5 sp). *(David, 2026-12-08)*
7. **Level-up:** load the 2024 class tables (SRD 5.2.1), and keep the variations some characters have in the app. Level 6 is probably in February 2027. *(David, 2026-12-08)*
8. **Video hosting:** in the app. *(David, 2026-12-08)*
9. **Group inventory starting copy:** David's device (Tidewick). The import offers to start the group inventory only while it is empty, so David imports first. *(David, 2026-12-08)* David started it on 2026-12-09, and the offer was then removed so no one else's old copy can be added on top. *(David, 2026-12-09)*

## Status

- [x] Order agreed and Phase A decisions answered (2026-12-08).
- [x] Phase A (branch `wishlist-phase-a`): hit dice (on the resources strip, set in Character details), the short rest dialog (typed rolls, refills, what comes back, 2 per long rest), long rest regains all hit dice, death saves at 0 hit points, resource form fields for short-rest regain and refills, character files updated. Checked on the local stack at 390px and desktop.
- [x] Phase B (branch `wishlist-phase-b`): group inventory. Mine | Group switch on the Inventory tab, shared purse, consumables and gear with shared counts, Give and Take, edit-mode add, edit and delete (with a confirm), live updates through Realtime, the last copy read only when offline. Checked on the local stack with two players, at 390px and desktop. Live since 2026-12-08: David OK'd the migration, and the party "Saltmarsh crew" has the five players, an empty purse and no items.
- [x] Phase C (branch `wishlist-phase-c`): electrum and platinum in both purses; a Journal tab; the import card, review dialog and Sheet section, from this device or an old backup file; the group inventory can start from the old one while empty. Checked on the local stack at 390px and desktop. The notice on the old tracker pointing to this app is still David's call.
- [x] Phase D (branch `wishlist-phase-d`): level-up wizard from the SRD 5.2.1 class tables (all 12 classes and their SRD subclasses), keeping each character's own numbers, with a to-do list on the Sheet afterwards. Checked on the local stack at 390px and desktop; a dry run on the five players' files gives the expected level 6 changes.
- [x] Phase E: the 1-minute tour (67 s, 2.7 MB MP4 in `public/tour/`), recorded by `scripts/record-tour.mjs` with the example character on the local stack; "New here?" card once per device and a Tour section on the Sheet. Checked at 390px and desktop.
