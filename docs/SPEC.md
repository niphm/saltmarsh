# Saltmarsh build spec

Saltmarsh (working name Turnwise, then Oar Else Crew) is a D&D character tracker for use at the table, mostly on a phone. This spec was written from a working prototype that David iterated on until he signed off on the design (7 Dec 2026). The prototype is in `prototype/` and is the reference for behavior and layout. Where this spec and the prototype disagree, ask David.

Rules edition: **D&D 2024** (the 2024 Player's Handbook / SRD 5.2).

## 1. What to build

A web app, hosted from this GitHub repo, with Supabase for sign-in and storage. Each signed-in player has their own characters. The app must work well on a phone (about 390px wide) and on desktop.

Decided:
- GitHub for code, Supabase for auth and data.
- 2024 rules.
- The feature set and layout in the prototype.

Decided by David on 7 Dec 2026 (these were the open questions):
- Front end: Svelte 5, TypeScript and Vite, with hand-written CSS ported from the prototype. No component kits.
- Hosting: GitHub Pages, deployed from `main` by GitHub Actions, at https://niphm.github.io/saltmarsh/ (replacing the old POC there).
- Supabase: restore the POC's paused project ("DND Saltmarsh Character App") and wipe its old tables. Show David the exact list of tables to drop and wait for his OK before dropping anything. Do not touch his other project, `saltmarsh-dm`.
- Sign-in: username and password, no email. Supabase stores a placeholder address behind the scenes; a forgotten password is reset by David in the Supabase dashboard.
- No self-registration (decided 7 Dec 2026, after Phase 6): David creates each player's login in the Supabase dashboard, and sign-ups are turned off. The app has no Create account screen. David supplies each player's character sheet, and that character is loaded into the player's account (one per account to start).
- Party visibility: each character is private to its player. The one shared thing is the group inventory (wish list Phase B, 2026-12-08): one party, its members set by David, as with logins.

Build phases (each ends in a pull request that deploys when merged):
1. Combat card and coin menus, casting, the companion view, the resources strip, rests and Undo, saved on the device only, using the example character.
2. Character header, hit points and conditions, the Actions and Spellbook tabs.
3. Inventory and coin purse, the Equipped body view, the Sheet tab.
4. Edit mode, character management, themes and portraits.
5. Supabase: sign-in, cloud save, offline use, portraits in Storage.
6. Audits, polish and the rename.

Decided by David for Phase 6 (7 Dec 2026):
- Name: **Oar Else Crew**, renamed **Saltmarsh** by David on 2026-12-10. Keep the address https://niphm.github.io/saltmarsh/ and the repo name.
- No offline app shell (service worker) and no home-screen icon or manifest.
- Rules: **no turns out of combat** (using things doesn't spend coins and the one-slot-per-turn warning doesn't apply); **Opportunity attack** for everyone on the Reaction coin, so it is never disabled; **Expertise** for skills.
- Not wanted: Warlock Pact Magic.
- Fixed without asking (from the audits): Dash and taking back movement, Action Surge in the middle of an Attack action, duration parsing, limits on amounts, level and proficiency bonus, the 2024 Cure Wounds dice in the example, accessibility (WCAG 2.2 AA), self-hosted fonts, and a per-theme browser bar colour.

## 2. Running the prototype

Open `prototype/index.html` in a browser (it loads `bodies.js` from the same folder, so serve the folder or open the file directly). Outside Claude it has no cloud storage and falls back to `localStorage`; the status light will read "Saved on this device only". It boots with an example character, Tidewick Greyholt, and his otter Pickle. Their stats are made up.

The prototype is one file of plain JavaScript that re-renders the whole page on every change. That is a prototype shortcut. Do not copy the architecture; copy the behavior.

## 3. Screens and behavior

### 3.0 Sign-in screen
The app name (Saltmarsh), "Welcome to the *Oar Else*" (the ship's name in italics, then a small ship icon in the accent colour), the crew's flag (David, 2026-12-10; see THIRD_PARTY_NOTICES.md), then Username, Password and Sign in. A note shows when coming from the old tracker (3.15). There is no Create account: David makes each login (supabase/README.md). Nothing focuses the boxes when the screen opens, so a phone's keyboard doesn't cover it; for the first 2 seconds a box only takes focus from a tap on it or its label, or from the keyboard (Safari can otherwise focus the first box by itself, say as the Sign out dialog closes).

### 3.1 Top bar
- Character switcher, save status light, Sign out, Short rest, Long rest, Edit toggle, and ? (How-to videos, see 3.17) at the very end: the top right corner on desktop, the end of the second line on a phone.
- Sign out (David, 2026-12-09) sits just right of the save status: at the end of the first line on a phone, beside the light on desktop. It always asks first ("You'll need your password to sign in again"), and warns instead if changes haven't reached cloud save. The Sheet tab's Account section has it too.
- In edit mode it also shows New character, theme swatches and Character details, and the bar gets a dashed accent highlight.

### 3.2 Play mode and edit mode
The app opens in **play mode**. Stats and setup do not change during play, so everything that changes them is hidden until the player taps **Edit**.

Hidden in play mode: every Add button; every per-row Edit button; spell slot setup; Character details; New character; Delete; theme swatches; body sex and size toggles; changing a portrait; toggling skill and saving throw proficiency.

Always available: spending and restoring anything (hit points, slots, resources, item counts, coins), conditions, rests, equipping and unequipping gear, switching characters, Undo.

### 3.3 Character header
- Tall portrait (3:4, cropped on upload, biased to the top of the image so faces stay in). It fills the height of the name, stats and hit points beside it rather than setting the card's height. With no picture, a small avatar with the name's first letter sits beside the name instead (56px on a phone, 72px on desktop).
- Name, species, class, level, background.
- Stats in two groups: combat (Armor, Initiative, Speed), and proficiency and spellcasting (Prof., Spell DC, Spell atk). DC is 8 + proficiency + casting ability modifier. A character without a casting ability has one group of four (Armor, Initiative, Speed, Prof.): on a phone one row with no picture, or two rows of two beside a picture. On desktop the groups sit side by side with a rule between them, to the right of the name when there's room.
- Hit point bar with the current amount larger than the maximum, one amount box and Damage, Heal, Temp buttons. Damage uses temporary hit points first. Colour by health: green above 60%, amber from 30% to 60%, red below 30%, and at 0 a red outlined bar that also says "Down" (not colour alone). Companions use the same bands. The dark themes share one green, amber and red; Sailcloth has darker versions of the same hues.
- Conditions as removable chips, with a picker to add one.
- Death saves, only at 0 hit points: three success dots and three failure dots (44px tap areas), marked from the player's own d20 rolls, with a line on how they work. Damage at 0 hit points adds a failure (the player marks a second for a critical hit); healing clears them; three successes shows "Stable", three failures "Dead".
- Phone layout: a picture on the left filling the height of the name and stats, with the stats in two rows of three beside it; with no picture, the avatar beside the name and the stats full width, each label beside its number. Hit point bar full width with its controls on one row beneath.

### 3.4 Combat card (the core of the app)
Always reachable while scrolling, full or compact:
- At the top of the page it is full. Once scrolled past, a one-line compact bar sits at the top of the screen instead: the round title (tap to open the full card), the three coins at a small size (they still open the coin menu) and movement left. The full card stays where it was in the page, so nothing under the player's finger moves.
- Opened by hand while scrolled, the full card sticks at the top until closed or the page is back at the top.
- Closed by hand (the round title has a chevron), it stays compact everywhere, remembered on this device, until opened again.
- In a companion's turn it is always full.

- Round counter: "Out of combat" or "Round N". Start combat, Next round, End combat.
- Actor switch: the character plus each companion. Each actor has its own action economy.
- Three coins: **Action, Bonus action, Reaction**. A lit coin is filled with a soft ring; a spent coin is hollow with a dashed edge, muted, and says "Spent" (on phones too). Restoring a coin plays a short pulse.
- Movement: a progress bar of feet remaining, with "− 5 ft" and "+ 5 ft" buttons. Each Dash adds another speed's worth (two with Action Surge). Taking back a step gives back 5 ft.
- **Active** row: lasting spell effects (see 3.6).
- A one-line log of what was used this round.

**Tapping a coin opens a menu** of everything that actor can do with it right now. This exists because players freeze on their turn; do not replace it with a toggle.
- Groups, collapsed by default, each showing a count of available options: Attack, Cast a spell, Abilities, Use an item, Anyone can (the universal actions on the Action coin, Opportunity attack on the Reaction coin). A universal option the actor already has as an ability of the same name is not listed twice.
- A group opens automatically when it is the only one, and Attack opens automatically in the middle of an Attack action.
- Unavailable options stay listed, dimmed, with the reason (no slots, none left, not enough of a resource).
- Footer: "Mark spent without choosing" or, on a spent coin, "Free it up". Out of combat there is nothing to mark spent, so there is no footer button.
- A Bonus action coin with no options at all for that actor is shown disabled and does not open. The Action and Reaction coins are never disabled (anyone can make an Opportunity attack).

**Out of combat there are no turns.** Using an ability, spell or item spends no coin, Dash adds no movement, and the coin menu says so.

**Extra Attack.** A character has "attacks per Attack action" (default 1). Abilities flagged as attacks count against it. After the first attack the Action coin stays lit and reads "1 more attack" ("1 more" under the coin on a phone); its menu then offers only attacks plus "Done attacking". Companions have the same field for Multiattack.

**Granting actions back.** An ability can be set to give back the action, bonus action or reaction when used (Action Surge). Used in the middle of an Attack action, or before the action is used, the extra action waits until the current one is finished; the coin menu says an extra action is coming.

**Next round** resets all three coins and movement for every actor and ticks effect durations.

Universal actions (2024): Dash, Disengage, Dodge, Help, Hide, Influence, Ready, Search, Study, Utilize. (Attack and Magic are covered by the Attack and Cast a spell groups.)

### 3.4a Tabs
Actions, Spellbook, Inventory, Equipped, Companions, Sheet, Journal, History in one horizontal row. The selected tab has a tinted background and an underline. The row scrolls sideways by itself to show the selected tab (never the page), and fades at an edge when more tabs are off screen.

### 3.5 Resources strip
Spell slots per level and class resources (sorcery points, etc.) as diamonds. Tap a filled diamond to spend one, a hollow one to restore it. Resources with more than 12 uses show a number with − and +. Each resource resets on short rest, long rest, or never. A long-rest resource can also give back a set number of uses on a short rest (2024 Rage and Channel Divinity: one), and a resource can be a short-rest option that refills another (Sorcerous Restoration: 2 Sorcery Points, once per long rest). Hit dice come last ("Hit dice (d6)", one per level); tapping them only marks them, since healing from them happens in the short rest dialog.

### 3.6 Spells
Spellbook tab: spells grouped by level, each with casting time, concentration and ritual tags, range, duration, a roll/effect line, and an expandable description. Unprepared spells are dimmed and cannot be cast. On phones the concentration tag reads "Conc." (the full word for screen readers).

Under the spell save DC heading, for characters with concentration spells: "Concentrating on X" with the time left and an End button, or a "Not concentrating." placeholder.

Casting:
- Cantrips cast immediately.
- From a coin menu, a leveled spell casts immediately when exactly one slot level can pay for it and it is not a ritual.
- Otherwise a dialog offers one button per usable slot level (upcasting marked), a ritual button if the spell allows it, and a folded "Change casting time" override (used for Quickened Spell).
- Casting spends the slot and the matching coin and logs it.
- The message after casting says what happened: the slot level used and how many of that level are left (marked upcast when higher than the spell's level), or "as a ritual (no slot)"; which coin was spent (in combat, for costs that use one); and "Concentrating on X", naming any spell it replaced. When nothing can pay for a spell, the message or the cast dialog says what's missing.
- A quick second tap on the same Cast or Use button (within 0.8 seconds) is ignored, so a double tap doesn't cast or use twice.

Lasting effects:
- Any spell whose duration is not instantaneous is added to the combat card's Active row. Concentration spells are marked.
- Duration text is parsed to rounds (1 round, 1 minute = 10, 10 minutes = 100, 1 hour = 600, 1 day = 14400; numbers may be words, units may be short, "until the end of your next turn" is 1 round). Unparseable durations are tracked with no countdown. Effects of an hour or more count down in hours.
- Next round decrements each effect while in combat. Expired effects are removed and named in the round log.
- Each effect has an × to end it early. A new concentration spell replaces the old one.

### 3.7 Warnings
Ask for confirmation before:
- Casting a concentration spell while concentrating on another.
- Casting a ritual or any spell longer than one action while concentrating.
- Spending a second spell slot in the same turn (2024: one spell slot per turn), in combat only. Reaction spells are exempt because the app cannot tell whose turn it is.
- Resting while combat is running, or a long rest while effects are active.

End concentration automatically, and say so:
- Dropping to 0 hit points.
- Gaining Incapacitated, Paralyzed, Stunned or Unconscious. With one of these, coin menus also warn that the character cannot take actions, bonus actions or reactions.

On taking damage while concentrating, show the save DC (10 or half the damage, whichever is higher). The app does not roll or resolve the save.

### 3.8 Actions tab
Abilities grouped by cost: Actions, Bonus actions, Reactions, No action needed, Longer than a turn. Each has a name, a roll/effect line, an optional linked resource with a cost per use, an attack flag, an optional "gives back" setting and a description. Use spends the coin and the resource, and the message says what's left of the resource (free casts, sorcery points) and which coin was spent. Universal actions sit under Actions as buttons. Actions and Reactions always show; with none of the character's own they say so ("No reactions of your own yet.") above the universal ones.

Above the groups, two shortcut sections, each shown only when it has something in it:
- **Favorites.** Abilities, spells and items the player starred, each with its usual button (Use, Cast, Equip). Every ability, spell and item row has a star (Actions, Spellbook, Inventory). The star is a flag on the record, so it syncs with the character and nothing is copied.
- **Consumables.** Every consumable, with what using it takes, how many are left and Use (disabled at none left). Using one here is the same as on the Inventory tab. A consumable's edit form can hide it from this list; a starred one shows under Favorites instead.

### 3.9 Inventory
- **Coin purse.** Amount, coin type (gold, silver, copper), Add or Spend. The purse always normalizes: 10 copper = 1 silver, 10 silver = 1 gold. Adding 36 copper gives 3 silver 6 copper. Spending 7 copper from 1 gp 2 sp 5 cp leaves 1 gp 1 sp 8 cp. Overspending is refused with a message. Platinum and electrum can be added or spent (1 pp = 10 gp, 1 ep = 5 sp) but the purse shows only gold, silver and copper (David, 2026-12-08).
- **Consumables.** Count with − and +, and Use, which spends the item's action cost and one of the item. In 2024 drinking a potion is a bonus action.
- **Gear.** Count, Equip or Unequip, and a tag showing where it is worn.
- **Mine | Group.** A switch at the top of the tab. Group is the party's shared inventory, for signed-in players who are in a party:
  - A shared purse (Add or Spend, same rules as above; overspending is refused). Consumables and Gear, each with − and + for the shared count, and Take, which moves one into this character's inventory (merging with an item of the same name and kind).
  - "Give an item to the group" picks one of this character's items and moves one of it to the group. Gear that reaches 0 leaves the character's inventory; a consumable stays at 0.
  - Edit mode adds Add consumable, Add item and Edit (name, quantity, consumable, action cost, description). Deleting a group item asks first.
  - Each item's description ends with who changed it last. Other players' changes appear straight away (Supabase Realtime) and again whenever the app comes back to the front.
  - Group changes have no Undo: they're shared, and the server makes each one atomically. Give and Take change the character too, and that change has no Undo either, so the two sides stay matched.
  - Offline, the last copy seen on this device is shown read only. Not signed in or not in a party: the Group side says so.

### 3.10 Equipped
A body outline with eleven spots: head, neck, back/cloak, armor/body, hands/arms, waist, main hand, off hand, ring left, ring right, feet. Each spot is a card joined by a line to a marker on the body. Filled spots use the accent color; empty ones read "+ Empty" in the placeholder style.

- Tapping a spot picks, swaps or clears the item. One item per spot.
- Inventory and Equipped are two views of the same `slot` field on an item. Changing either updates the other.
- Items equipped with no body spot are listed below the figure.
- Body: male or female outline, and D&D size category Small, Medium or Large, drawn at different heights and centered vertically. No portrait is drawn on the head.
- Outline art is from react-native-body-highlighter (MIT). See `THIRD_PARTY_NOTICES.md`. Marker positions per outline are in `prototype/bodies.js`.
- On a phone the figure scrolls sideways rather than shrinking.

### 3.11 Companions
Each pet or companion has a portrait, kind, hit points, armor, speed, attacks per action, notes, and its own actions with costs.

Selecting a companion in the combat card, or using one of its actions, switches to a **companion-only view**: the combat card recolors to the theme's companion color and reads "Companion turn: NAME", the companion's full card docks directly beneath it as one continuous frame, and the character's header, resources and tabs are hidden. A "Back to CHARACTER" button returns.

### 3.12 Sheet
The level, with Level up (see 3.16) and any to-do items left from levelling up, each with a button to the right form and Done. Then ability scores and modifiers, saving throws, skills (with proficiency or Expertise; in edit mode a tap steps a skill through proficient, Expertise and back), features and traits with descriptions, free-text notes, a How-to videos section (see 3.17), the Old tracker section (bring data over from this device or from the old Data page's backup file; see 3.15), and Delete character (edit mode only).

### 3.12a Journal
One entry per session, newest first (by date played, then session number). Each has a title, session number, date played, summary, key events, NPCs, places, quests and leads, loot and rewards, follow-ups and tags, as in the old tracker. A closed entry shows its title, "Session 7 · Nov 22, 2026" and the start of the summary; opening it shows the filled-in parts under headings. A search box matches any part. New entry and Edit are always there, not only in edit mode, since writing up a session is part of play. A new entry suggests the next session number and today's date. Add, edit and delete have Undo.

### 3.13 Rests
- Short rest opens a dialog:
  - Hit dice: how many are left, and a box for the roll from the player's own die. Each die spent heals the roll plus the Constitution modifier (at least 1), and the hit points update as dice are added. A roll typed but not yet added counts when Rest is pressed.
  - Options: short-rest refills that would do something (a use left, and something to refill), each with a checkbox, unticked.
  - Comes back: what returns on its own.
  - Rest applies it all as one change (one Undo).
- The table allows 2 short rests between long rests (David's rule, `SHORT_REST_LIMIT`). A third says to take a long rest first.
- Long rest: restores all resources and spell slots, all hit dice (2024), full hit points for the character and companions, clears temporary hit points, death saves and all effects, and counts short rests afresh.
- Both end combat.

### 3.14 Undo
Every change shows a confirmation message with **Undo**, which restores the character to the state before that change. One level is enough. This matters at the table; keep it. The message stays up while the pointer or keyboard focus is on it, and Ctrl+Z (Cmd+Z on a Mac) also undoes.

### 3.15 Bringing data over from the old tracker
The old character pages (niphm.github.io/characters/) saved to the same site's storage as this app, so the app reads a player's old data straight off their device. `src/lib/data/oldTracker.ts` lists each character's old keys and maps its old pip names to this app's resource ids; `src/lib/rules/oldapp.ts` does the rest.
- When the device has old data for the open character, a card above the header says "Found your old tracker data … Bring it over?" with Review and Not now. Not now hides it on this device; the Sheet tab's Old tracker section always offers it, plus a backup file from the old Data page for a device without the data.
- Review lists what would change: hit points, used pips and slots, hit dice, death saves, short rests, conditions (free text matched to known conditions; the rest is listed as left out), concentration, coins (platinum and electrum turned into gold and silver), item counts matched by name, new items, and journal entries not already here. Items only in this app stay. Bringing it over is one change with Undo.
- The old Group inventory is never brought over. The shared group inventory was started from David's device (Tidewick) (David, 2026-12-08), and once that was done the offer was removed (David, 2026-12-09), so no player's stale per-device copy can be added on top of it, even if the group later runs empty. Players see the group as it is in the cloud on first load, then each change live.
- Coming from the old tracker (David, 2026-12-09): after unlocking, the old page asks "Try the new app?" with New and Stay here. Stay here closes the question. New signs in to this app with the same username and password (David sets each login's password to match the old one) and leaves `turnwise.v2.handoff` ({from: 'old', at, access_token, refresh_token}) on the shared site storage, then opens this app. The app reads and removes it on start (`parseHandoff`; older than 10 minutes is ignored), signs in with that session, and once the character is in and cloud save has caught up opens Review straight away, or says the character already matches. If the old page couldn't sign in, the hand-off has no session: the sign-in screen says "Welcome over from the old tracker" and Review follows the sign-in. The old page's code is `vault.js` in niphm/characters.

### 3.16 Level up
The Sheet's Level up button opens a wizard; nothing changes until its last step, and the whole level-up is one Undo. It reads the 2024 class tables in `src/lib/data/classes.ts` (from the SRD 5.2.1, credited in THIRD_PARTY_NOTICES.md; the feature descriptions are short summaries written for the app). The class comes from the class name ("Berserker Barbarian"); if none is found the player picks it. Multiclassing isn't covered.
- Hit points: the fixed amount (half the die + 1) or a typed roll, plus Constitution, plus extra per level from features such as Tough (suggested from the character's features), at least 1. Hit dice follow the level.
- From the class table, each number editable: proficiency bonus, attacks, class speed bonus, spell slots (Pact slots move up a level), and resource maximums matched by name (Rage, Channel Divinity, Sorcery Points, Focus Points, Wild Shape...), plus resources the level brings. Numbers move by the table's change, so a character's own difference is kept (one extra Channel Divinity stays one extra). Resources the table doesn't know, such as free casts, are left alone.
- New features from the class and SRD subclasses, skipping ones the character already has, with any uses and actions they bring.
- A subclass not in the SRD (Tempest, Wild Magic, Divine Soul) has its features in the character's own `subclassFeatures`, written in our own words and kept in the character's private record, not in the public code. The wizard adds them at their level like SRD ones; an action can spend a resource the character already has (Bend Luck spends Sorcery Points). Without them, the to-do list says to add the feature from the book.
- Afterwards, a to-do list on the Sheet: Ability Score Improvement or Epic Boon, a subclass feature for a subclass not in the SRD, more cantrips or prepared spells, a new spell level, changed dice (Rage Damage, Martial Arts, Sneak Attack), and the new proficiency bonus.
Decided by David on 2026-12-08: load the SRD class tables and keep each character's own variations. Level 6 is expected around February 2027.

### 3.17 How-to videos
Short captioned videos at phone size, served with the app (`public/tour/<id>.mp4`, H.264 so iPhones play it, with a thumbnail `<id>.jpg`). Hosting them in the app was David's call (2026-12-08); the third take (2026-12-10, plan and decisions in docs/TOUR-PLAN.md) split one long tour into a highlights video and short how-to videos.
- **The videos** (`src/lib/data/videos.json`, in this order): Highlights (cloud save, the group inventory, turn tracking, companions and the Level up wizard, marked NEW, with an end card pointing at ?), Finding your way, Hit points and rests, Your turn in combat, Spells and slots, Companions, The group inventory, History, and Your character. Each opens with a short title card. Captions are big and short (a headline and a short line), one idea per scene; the area a scene is about is lit up with the rest shaded, the page scrolls so it sits mid-screen, and the caption sits right beside it. Silent: they play muted.
- **The ? button** at the end of the top bar (the top right corner on a wide screen, the end of the second line on a phone), labelled "How-to videos", opens the list: each video's thumbnail, title, one line on what it covers and its length. Tapping one plays it in the same dialog, with its captions listed as text under it (for screen readers), All videos to go back, and Next: the following video. The Sheet tab's How-to videos button opens the same list. The list comes from `videoList` in `src/lib/rules/tour.ts`.
- **The notice** (David, 2026-12-09): a bar at the top of the page, "New: see the highlights (1:05). More how-to videos under ? at the top.", with Watch (plays the highlights) and × (Close). Watching leaves it up; × hides it until the next sign-in (`turnwise.v2.tourSeen`, cleared by signing in and by Sign out). Not shown on the companion view.
- **Re-recording:** `node scripts/record-tour.mjs [id…]` records every video, or the ones named, each from a fresh start on the local stack (the bundled example character, a local-only login and party, made-up history), so no real player data appears. It draws the cards, captions, spotlight and tap circles in the page and has Chrome encode the MP4 (no ffmpeg); `scripts/mp4-faststart.mjs` then rewrites Chrome's fragmented MP4 so it can be seeked (no re-encoding). It writes each video's length and scene times into `videos.json`, takes the thumbnail from the first scene, refuses a recording that isn't 780 × 1688, and `--frames` saves a screenshot per step instead. Finding your way shows the video list, so record it after the others. Re-record a video after UI changes it shows.

### 3.18 History
An audit trail, on the History tab after Journal (David, 2026-12-09; plan in docs/HISTORY-PLAN.md). Read only.
- **Two sides:** the character on screen, and the group inventory (a switch, as on the Inventory tab; the choice is kept while switching tabs). There is no view of other players' characters.
- **Grouped by day, newest first.** A day runs until 4 am, so a session past midnight stays together. Each day's heading has the date ("Today · Wednesday 9 December"; the year only for an earlier year), the number of changes and the time span. The newest day is open; older days fold.
- **Each entry:** the time, the headline (the rules function's message, or one made from what changed) and an area tag. Tapping it lists each field that changed, before → after ("1st-level slots left: 4 → 3"). Group entries say who made the change.
- **Filters** (character side): All, Combat & HP, Spells & resources, Items & coins, Rests, Edits, Journal. A search box matches the headline and the changes. It loads 300 entries at a time; Show older loads more.
- **What's recorded:** every change that goes through app state's `apply()`, found by comparing the character before and after (`historyEntry` in `src/lib/rules/history.ts`). Its tables name each field and its area; a field they don't name is still recorded under a label made from its name. Not recorded: favourite stars, Show on Actions tab, the turn's own bookkeeping (coins, movement) unless the change has a message, switching tabs or characters, and copies loaded from cloud save. A new character gets "Created this character."
- **Undo:** the newest entry is held on the device while Undo could still take its change away; Undo drops it, so undone changes are never saved (David, 2026-12-09). It goes up with the next change, when Undo stops being possible, on sign-out, or the next time the app starts.
- **Kept forever** (David, 2026-12-09). Entries wait in `turnwise.v2.historyQueue` on the device and go up a moment after each change, so history works offline; the tab shows the device's waiting entries straight away.
- **Group inventory:** written on the server by triggers on `party_items` and `parties`, with the username, so it's complete whichever device or version made the change. The list reloads when a group change arrives live.
- **Who made it:** the server stamps each character entry with the username that made it. An entry made by someone else (an admin, 3.19) says "by tidewick".

### 3.19 Admin and test mode
For testing and troubleshooting (David, 2026-12-09). The right belongs to the login, not the character: only logins in `public.admins` (just `tidewick`) have it, and that list is changed in SQL only.
- **Admin button** in the top bar, only for an admin. Admin mode adds every other player's characters to the character list, under "Other players", with their username. Picking one loads it fresh from the cloud. It can be viewed and changed like the admin's own; changes save straight to that player's row (last save wins, as with two devices). A banner says whose character it is.
- Other players' characters are never kept on the admin's device or synced as the admin's. Turning admin mode off (or signing out) closes them and goes back to the admin's own character. An admin can't delete another player's character, and no one can move a character to another player.
- Their History tab shows the character's own history; the admin's changes appear there marked "by tidewick".
- **Test mode** (a switch in the admin banner, kept on the server): changes are still real, but the history they make, the character's and the group inventory's, is marked Test and shown only while test mode is on. A red-edged banner says so while it's on.

## 4. Visual design

- Eight themes, chosen per character. Five come from the players' pages in David's earlier character tracker: Harbor (Azrael: hull navy, sea teal, brass; the default), Midnight (Tidewick: midnight navy, sky blue, gold), Hearth (Hestia: hearth green, violet, gold), Storm (Miku: violet, sea teal, gold) and Forge (Kenpachi: iron, ember copper, steel). Three more: Corsair (burgundy, gold), Lighthouse (slate, signal yellow) and Sailcloth (the light theme: canvas, navy, sea blue). Each defines an accent and a second "companion" color, and every text color meets WCAG AA contrast (`src/styles/themes.test.ts` checks). They replaced the prototype's four (Tidewater, Ember, Feywild, Vellum); a saved character on one of those gets the closest new theme (Harbor, Forge, Storm, Sailcloth).
- Type: Source Serif 4 for the character name, big numbers, coin letters, round counter and dialog titles. Alegreya Sans for all body text, buttons and labels. David rejected a blackletter display face and a geometric sans. The fonts are served with the app (Fontsource packages), not from Google.
- Coins are the signature element: round, filled with the accent, a short flip animation when spent. Respect `prefers-reduced-motion`.
- Rows are compact: buttons at the top right, the name and details flowing around them (so a second line uses the full width), description expands on tap. The buttons' 44px tap areas reach up into the gap above the row, not down over the details. The main button (Use, Cast, Equip) has one minimum width so stars and buttons line up.
- Four text levels in every theme: `--ink` for names and numbers, `--ink-2` (a mix of ink and mute) for descriptions and details, `--mute` for labels and metadata (at least 5.5:1 on every surface), and disabled controls, which are unfilled with a dashed edge and mute text rather than faded. No opacity on text; no text under 12px. `themes.test.ts` checks the levels stay apart.
- Empty lists and spots use one placeholder (`Empty.svelte`): a subtle line icon and a short sentence in a dashed outline.

## 5. Data model

The prototype stores one JSON document per character. Field names below are the prototype's; rename freely but keep the meaning.

Character:
- `id`, `name`, `race` (species), `cls`, `level`, `background`, `skin` (theme), `portrait`
- `hp {cur, max, temp}`, `hitDice {die, used}` (one per level), `deathSaves {success, fail}`, `shortRests` (since the last long rest), `ac`, `speed`, `initBonus`, `prof`, `attacks`
- `abil {str, dex, con, int, wis, cha}`, `saves [ability]`, `skills [name]`, `expertise [name]` (a subset of skills), `spellAbil`
- `slots [9]`, `slotsUsed [9]`
- `resources [{id, name, max, used, reset: short|long|none, shortRegain, refillId, refillAmount, desc}]`
- `actions [{id, name, cost, detail, resId, resCost, attack, grants: a|b|r, desc, fav}]`
- `spells [{id, name, level, cost, range, duration, detail, conc, ritual, prepared, desc, fav}]`
- `items [{id, name, qty, consumable, cost, slot, desc, fav, quick}]` (`fav`: starred; `quick`: a consumable listed on the Actions tab, on by default)
- `coins {gp, sp, cp}`
- `conditions [name]`, `conc` (name of the concentration spell), `effects [{id, name, conc, rounds|null}]`
- `features [{id, name, desc}]`, `notes`
- `subclassFeatures [{level, name, desc, resource {name, max (number or ability), reset, shortRegain} | null, action {name, cost, detail, resCost, uses} | null}]` (a non-SRD subclass's features for the level-up wizard)
- `todo [{id, level, text, form}]` (what is left after levelling up; `form` is the form its button opens)
- `journal [{id, session, date (YYYY-MM-DD), title, summary, events, npcs, places, quests, loot, followUps, tags, createdAt, updatedAt}]`
- `bodySex: m|f`, `bodySize: s|m|l`
- `pets [{id, name, kind, portrait, hp {cur, max}, ac, speed, attacks, desc, actions [...], turn}]`
- Combat state: `round`, `roundLog [text]`, `turn {a, b, r, moved, dash, extra, atk, lsp}`

`cost` is one of `action`, `bonus`, `reaction`, `free`, `long`. In `turn`, `a`/`b`/`r` are spent flags, `moved` is feet moved, `dash` is feet added by Dash, `extra` is extra actions waiting (Action Surge), `atk` is attacks left in the current Attack action, and `lsp` is the spell a slot was spent on this turn.

## 6. Supabase

The prototype's cloud save is storage built into the Claude page it was published on. It does not exist outside Claude. Replace it; do not port it.

Suggested starting point:
- `characters` table: `id uuid`, `owner uuid` referencing `auth.users`, `name text`, `data jsonb`, `updated_at timestamptz`. Row-level security so a user can only read and write their own rows.
- Portraits in a Storage bucket, with the path saved on the character. The prototype embeds them as data URLs inside the document, which is a shortcut.
- Save on change, debounced (the prototype waits 700 ms and never overlaps writes). Show save status. Keep working offline and sync when back.
- Decide how two devices editing the same character are reconciled. The prototype is last-write-wins and loads once at startup.

Whether combat state (`turn`, `round`, `roundLog`) belongs in the same document or separately is open. In the prototype it is saved with the character so a phone refresh mid-fight loses nothing.

Group inventory (wish list Phase B): `parties (id, name, copper)`, `party_members (party_id, user_id)` and `party_items (id, party_id, name, qty, consumable, cost, description, changed_by, updated_at)`, one row per item so two players changing different items never overwrite each other. Row-level security limits every table to the party's members; players can't change membership or the party row. Counts change through `party_item_adjust` and `party_item_take`, and the purse through `party_coins_change`, each atomic on the server. A trigger stamps `changed_by` with the username. `party_items` and `parties` are in the `supabase_realtime` publication. David creates the party and its members in SQL (see supabase/README.md).

History (3.18): `character_history (id, character_id, owner, at, area, summary, changes, saved_at)`, written by the app with ids made on the device (a retry is ignored, not doubled); a player can insert and read their own rows and can't update or delete any. `party_history (id, party_id, at, username, kind, item, changes)` is written only by the `party_items_history` and `parties_purse_history` triggers; members can read their party's. Applied to the live project 2026-12-09 with David's OK (version 20261209210152).

Admin and test mode (3.19): `admins (user_id, test_mode)`, readable and switchable (test mode only) by its own login. `is_admin()` gates extra policies: admins read and update every character (no insert or delete), read every history and add history for any character, and read and upload portraits in any folder. `admin_characters()` lists every character with its player's username for admins (nothing for anyone else). The `characters_keep_owner` trigger stops anyone signed in from moving a character to another account. `character_history` gains `made_by` (stamped by a trigger) and `test` (only admins may set it); `party_history` gains `test`, set by its triggers from the admin's test mode. Applied to the live project 2026-12-09 with David's OK (version 20261209212109).

## 7. What the prototype does not do

Carry these forward as known gaps, not as requirements, unless David asks:
- No dice roller. Nothing is rolled or resolved automatically.
- No rules database. Spells, abilities and items are typed in by hand. (The level-up wizard uses the SRD class tables; see 3.16.)
- No exhaustion levels, inspiration or initiative order. (Hit dice and death saves were added with the wish list's Phase A; see docs/WISHLIST-PLAN.md.)
- Two-Weapon Fighting, weapon masteries and similar are not enforced.
- Reaction spells are not checked against the one-slot-per-turn rule.
- Lasting effects are tracked for spells only, and only for the character, not companions.
- Durations do not tick outside combat.
- Small is a scaled-down adult outline, not halfling proportions. No species-specific bodies.
- The size steps are compressed (Small is about three-quarters of Medium) so the figure stays tappable.
- The sample character's class features are from the 2014 Divine Soul sorcerer.
- Editing happens in generic forms; there is no guided character creation.
- Multi-character, but no party or DM view. Only the group inventory is shared.

## 8. Things David said he likes about his earlier app

Keep these strong: consumable, ability and inventory tracking; descriptions and character-specific information on everything; color themes; the self-converting coin purse.
