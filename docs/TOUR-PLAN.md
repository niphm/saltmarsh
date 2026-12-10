# Tour video, take 2

David, 2026-12-09: the tour (SPEC 3.17) is out of date, and it should have more pizzazz, steering players to
what's new and exciting: automatic cloud save, the group inventory, and others. It should be as much an
introduction to the app as a guide to how it works. And players should be offered it in a closable notice at the
top of the app that comes back each time they sign in.

## What's out of date in the current tour

Recorded 2026-12-08 (`95a4ca6`). Since then:
- **Top bar:** Sign out now sits beside "Saved to cloud". Every frame of the old video shows the old bar.
- **Tabs:** History is new, after Journal. The old video's tab row doesn't have it.
- **Not shown at all:** cloud save, History, the short rest's hit dice, Level up (only mentioned), themes and portraits,
  the effect countdown, companions, live group updates.
- **Tone:** it's a plain feature walk-through: 14 captions of "tap this, then this". Nothing says why this beats a paper
  sheet or the old tracker, and nothing explains how the screen is laid out.

## Where players find it: the tour notice

Today a "New here? Watch the 1-minute tour" card shows once per device, and Watch or Not now hides it for good.
The Sheet's Tour section always has the video too. The new notice:
- A slim bar at the top of the page, under the top bar: "**New:** see what Oar Else Crew can do, and how it works."
  with **Watch the tour** and an **×** to close it (44px tap area, labelled "Close").
- **×** hides it until the next sign-in. Watching doesn't hide it, so it's there to watch again later.
- **Comes back at each sign-in**, automatically. Players stay signed in for weeks, so in practice that's a new
  device, or after Sign out. (If David wants it more often, "each time the app opens" is the other choice.)
- Not shown on the companion view.
- The Sheet's Tour section stays, so the video is always one tap away.
- How: "closed" is remembered in `turnwise.v2.tourSeen` as now, and is cleared when someone signs in (and by Sign out's
  `clearDevice()`). No new storage key.

## The idea

About 90 seconds, one phone, three acts. It opens with why the app is worth using, then walks through how it works,
in the order a player meets things at the table. David's highlights are marked **NEW**: cloud save, the group
inventory, History, combat and action tracking, and companions.
1. **Welcome:** what's where on the screen; your character on any device, saved by itself; your crew's shared stash;
   a record of everything.
2. **At the table (the guide):** hit points, your turn's action, bonus action and reaction, casting, slot diamonds,
   Undo, your companion's turn, next round, rests.
3. **Your character:** the tabs (Spellbook, Inventory and Equipped, Sheet and Level up, Journal), Edit mode, themes
   and portraits.

## Pizzazz (all of it drawn by the page, so the current recorder can capture it)

- **Title card** (about 2.5 s): "Oar Else Crew", a tagline, the theme's colours. Also becomes the poster.
- **Chapter chips** between acts ("Welcome", "At the table", "Your character"), sliding in at the top.
- **NEW badges** on the captions for the newest features.
- **Spotlight:** dims everything but the thing being talked about (the save light, the Group switch, a History row),
  so a viewer on a small screen knows where to look. Easier to read than zooming, and doesn't jump.
- **Two-line captions:** a bold headline ("Saved to the cloud. Automatically.") and a smaller line with the detail.
- **Theme montage:** the same character flicking through three or four themes in quick cuts.
- **End card:** "Sign in with the username David gave you", the address, "Saved as you go".
- **No music:** the video plays muted in the app, and music needs a licence and a notice.

## A guide as well: jump to a part

The tour dialog already lists the captions as text for screen readers. Each chapter in that list becomes a button that
jumps the video to that point ("Combat", "Companions", "Rests", ...). The recorder notes each scene's start time
in `tour.json`, so the times always match the video. A player who only wants to know how rests work taps Rests.

## Script (about 90 seconds)

| # | Scene | Caption (headline / detail) | Shows |
|---|---|---|---|
| 0 | Title | **Oar Else Crew** / Your character, alive at the table. | Title card |
| 1 | Chip: Welcome | | |
| 2 | Lay of the land | **Everything for the fight up top. The rest in the tabs.** / Your character and rests in the top bar; hit points and your turn below; tabs for spells, things, notes. | Spotlight moves: top bar → header → combat card → tab row |
| 3 | Cloud save **NEW** | **Saved to the cloud. Automatically.** / No save button. Phone, tablet or laptop: sign in and it's all there. Works offline and catches up. | Spotlight on "Saved to cloud" as it flicks to Saving… and back after a change |
| 4 | Group inventory **NEW** | **One stash for the whole crew.** / Shared items and purse. Give and take, and everyone sees it straight away. | Inventory → Group, spotlight; Give an item to the group, it appears |
| 5 | History **NEW** | **Every change, by session.** / What happened last game, and who took the rope. | History tab, a day opens, the group side's "by …" |
| 6 | Chip: At the table | | |
| 7 | HP | **Type an amount, tap Damage or Heal.** / Temp for temporary hit points. Conditions sit just below. | Type 7, Damage; 4, Heal |
| 8 | Combat **NEW** | **Your turn, tracked.** / Start combat, then tap A, B or R (action, bonus action, reaction) to see everything you can do. Spent ones grey out. | Start combat, spotlight on the coins, Action menu |
| 9 | Cast | **Cast a spell; the slot is spent for you.** / Concentration and countdowns are tracked too. | Magic Missile, then Bless with its round countdown |
| 10 | Diamonds | **Tap a diamond to spend a slot or a use.** / Tap again to get it back. | Slot pips |
| 11 | Undo | **Made a slip? Every change has Undo.** | Undo |
| 12 | Companion **NEW** | **Your companion takes its turn too.** / Tap its name: its own hit points, attacks and actions. | Tap Pickle in Whose turn: the card recolours, "Companion turn: Pickle", one of its actions |
| 13 | Next round | **Next round gives it all back.** / Countdowns tick down. End combat when the fight's over. | Next round, countdown ticks down, End combat |
| 14 | Rests | **Short rest with your own dice.** / Spend hit dice, pick what comes back. Long rest brings back everything. | Short rest dialog with a hit die roll |
| 15 | Chip: Your character | | |
| 16 | Tabs | **Spells, things and gear, one tab each.** / The Spellbook says what each spell does. Equipped shows what you wear. | Spellbook, Inventory, Equipped body, quick cuts |
| 17 | Sheet and Level up | **Scores, skills, features, and Level up.** / Level up walks you through it step by step. | Sheet, wizard's first step |
| 18 | Journal | **Your session notes, with your character.** | Journal entry |
| 19 | Edit and themes | **Make it yours.** / Tap Edit to add spells, items and actions, change your portrait, or pick one of eight themes. | Edit on, theme montage, a portrait |
| 20 | End | **Sign in with the username David gave you.** / niphm.github.io/saltmarsh. Saved as you go. | End card |

## The work

1. **The tour notice** (small, can ship before the video): the bar, ×, back at each sign-in; SPEC 3.17.
2. `src/lib/data/tour.json`: the new captions (headline + detail, a NEW flag, chapter, start time).
3. `scripts/record-tour.mjs`: title and end cards, chips, badges, spotlight, theme montage, the new scenes, and
   writing each scene's start time. It still runs only against the local stack with the example character and
   local-only logins, so no real player data appears.
4. The tour dialog: the chapter list jumps the video.
5. "1-minute tour" becomes "the tour" everywhere.
6. Re-record, check at 390px and on desktop, check on an iPhone (still open from last time), update SPEC 3.17.

## Decisions (David, 2026-12-09)

1. **Length:** about 80 seconds; the guide scenes added since take it to about 90. It came out at 1:40 (see Status).
2. **One phone only:** no side-by-side screens; the captions say that others see changes straight away.
3. **Highlights marked NEW:** cloud save, group inventory, History, combat and action tracking, companion management.
   Short rest and Level up stay in, without the badge.
4. **Style:** all of it: title and end cards, chapter chips, NEW badges, spotlight, theme montage. No music.
5. **Notice:** a closable notice at the top offering the video; closing it lasts until the next sign-in.
6. **Purpose:** an introduction and a guide to how the app works.

## Status

- 2026-12-09: plan drafted; notice and guide scenes added.
- 2026-12-09: built (SPEC 3.17). The video runs 1:40: every scene is down to about the time its caption takes to read, so a shorter video would mean dropping scenes. The jump list makes the length matter less.
- Found while building: Chrome's recorder writes a fragmented MP4 that can't be seeked (the first video had this too), and Chrome 158 sometimes starts the capture at half size and grows it mid-stream, which breaks decoding. Fixed: High profile, wait for full size, then `scripts/mp4-faststart.mjs` makes the file seekable; the script refuses a recording that isn't 780 × 1688.
- Also fixed: a resource's message read "Spent one Sorcery points"; it's now "Sorcery points: spent one."
- Not done: checking on an iPhone.
- 2026-12-10: David renamed the app **Saltmarsh**. The notice and captions use it; the recorded video still shows "Oar Else Crew" on its title card until it's re-recorded (on hold: David has more feedback first).

---

# Take 3: short videos (proposed 2026-12-10)

David's feedback on take 2: too long, too fast, covers too much. Instead: a short highlights video for
the first-time notice, and short how-to videos for the app's features, reached from a **?** button.

## Pace (the "too fast" fix)
- One idea per scene, one tap per scene where possible (take 2 often did two or three).
- Each scene: the caption comes up, about 1 s still, the tap (with its dot), then about 2 s on the result.
  A scene lasts at least 6 s; longer captions get 2 s plus about 0.3 s a word.
- Captions are bigger (David: take 2's text was too small) and shorter: a headline of a few words, plus
  at most a short detail line.
- No chapter cards (each video is one topic). A short title card (about 1.5 s); only the highlights
  video has an end card.
- At most 5 or 6 scenes a video, so 30 to 50 s each.
- Eyes stay mid-screen (David, 2026-12-10): every scene lights up the area it's about and shades the rest
  darker, the page scrolls so that area sits in the middle, and the caption sits right beside it (above or
  below, whichever is nearer the middle, keeping its side through the scene). For the save light, at the
  very top, the page slides down for that scene.
- Moving between areas, the whole screen stays shaded (never bright, never lighting the wrong thing); a
  caption that has to change sides fades across rather than sliding over the lit-up area.
- A feature in a tab starts on the tab, then widens to what's in it (David, 2026-12-10): the group
  inventory lights the Inventory tab, then the tab with the stash; companions light the Companions tab,
  then the tab with Pickle's card, then move to the combat card for Pickle's turn.
- Companions starts on the tab bar with its tab cut off, and a finger swipes the bar along to it.
- Tap circles only for taps the scene is about: taps that set up the next scene (in the shade) show none,
  and a circle stays on the button it tapped even if the page moves.

## The videos
| # | Video | About | Scenes |
|---|---|---|---|
| 1 | **Highlights** (the notice) | 40 s | Saved to the cloud automatically · the group inventory · your turn tracked (action, bonus action, reaction) · companions take their turn · the Level up wizard · end card: "Tap ? for how-to videos" (History left out: David, not exciting enough) |
| 2 | Finding your way | 40 s | The top bar (character, save light, rests, Edit) · hit points · the combat card · the tabs · the ? button |
| 3 | Hit points, conditions and rests | 50 s | Damage and Heal · temporary hit points · add and remove a condition · short rest with hit dice · long rest |
| 4 | Your turn in combat | 50 s | Whose turn and the round · the Action menu · bonus action and reaction · moving 5 ft at a time · Next round · End combat |
| 5 | Spells and slots | 50 s | Cast from the Action menu · the slot is spent for you · concentration and its countdown · tapping slot diamonds · Undo |
| 6 | Companions | 35 s | Switching to the companion's turn · its card · using its attack · its hit points |
| 7 | The group inventory | 35 s | Shared items · giving an item to the group · taking one · the purse |
| 8 | History | 30 s | Today's changes · last session · the group side · who did what |
| 9 | Your character | 50 s | Spellbook, inventory and Equipped · the Sheet · Level up · the Journal · Edit and themes |

About 6½ minutes in all, but nobody has to watch more than the one they want. Any of 2–9 can be
dropped or merged.

## Delivery
- **? button** at the top right of the top bar (the first row on a phone, after Sign out), 44 px, labelled
  "How-to videos". It opens a dialog listing the videos: a poster frame, the title, one line on what it
  covers and its length. Tap one to play it in the same dialog, with Back to the list, and when it ends a
  "Next: …" button. The captions are listed as text under the player, for screen readers.
- **The notice** stays as it is (back at each sign-in, × hides it until the next), but reads
  "New: see the highlights (40 s)" and plays video 1.
- **The Sheet tab's Tour section** becomes a "How-to videos" button that opens the same list.
- **Files:** `public/tour/<id>.mp4` and `<id>.jpg`, about 2–3 MB each, downloaded only when played.
  The take-2 `tour.mp4` goes.
- **Data:** `tour.json` becomes a list of videos, each with its scenes; the list's lengths and times come
  from `src/lib/rules/tour.ts` (tested).
- **Recording:** `node scripts/record-tour.mjs [id…]` records one video or all of them, each from a
  fresh seeded state on the local stack, with the same High-profile, size-check and faststart steps.

## Order of work
1. Record **Highlights** alone with the new pace, and send it to David to review. **Stop there** until he
   has (David, 2026-12-10).
2. Then the ? button, the video list and the notice change.
3. Then videos 2–9, sent to David as they're done.

## Status (take 3)
- 2026-12-10: Highlights reviewed three times (shade, mid-screen captions, tab first, swipe, no stray taps) and approved by David.
- 2026-12-10: built (SPEC 3.17): the ? button, the video list and player, the notice's Watch plays Highlights, the Sheet tab's button opens the list. Videos 2–9 recorded (35 s to 1:02 each) and sent to David. The old tour video, its jump list and `tour.json` are gone.
- Not done: checking on an iPhone.
