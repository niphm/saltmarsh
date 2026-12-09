# Tour video, take 2

David, 2026-12-09: the tour (SPEC 3.17) is out of date, and it should have more pizzazz, steering players to
what's new and exciting: automatic cloud save, the group inventory, and others.

## What's out of date in the current tour

Recorded 2026-12-08 (`95a4ca6`). Since then:
- **Top bar:** Sign out now sits beside "Saved to cloud". Every frame of the old video shows the old bar.
- **Tabs:** History is new, after Journal. The old video's tab row doesn't have it.
- **Not shown at all:** cloud save, History, the short rest's hit dice, Level up (only mentioned), themes and portraits,
  the effect countdown, live group updates.
- **Tone:** it's a plain feature walk-through: 14 captions of "tap this, then this". Nothing says why this beats a paper
  sheet or the old tracker.

## The idea

About 80 seconds, one phone, three acts. David's highlights are marked **NEW**: cloud save, the group inventory,
History, combat and action tracking, and companions.
1. **Why it's great:** your character on any device, saved by itself; your crew's shared stash; a record of everything.
2. **In a fight:** action, bonus action and reaction tracking, spells and countdowns, Undo, your companion's turn.
3. **Make it yours:** a short rest, themes and portraits, Level up, the Journal.

## Pizzazz (all of it drawn by the page, so the current recorder can capture it)

- **Title card** (about 2.5 s): "Oar Else Crew", a tagline, the theme's colours. Also becomes the poster.
- **Chapter chips** between acts ("Your crew", "In a fight", "Make it yours"), sliding in at the top.
- **NEW badges** on the captions for the newest features.
- **Spotlight:** dims everything but the thing being talked about (the save light, the Group switch, a History row),
  so a viewer on a small screen knows where to look. Easier to read than zooming, and doesn't jump.
- **Two-line captions:** a bold headline ("Saved to the cloud. Automatically.") and a smaller line with the detail.
- **Theme montage:** the same character flicking through three or four themes in quick cuts.
- **End card:** "Sign in with the username David gave you", the address, "Saved as you go".
- **No music:** the video plays muted in the app, and music needs a licence and a notice.

## Script (about 80 seconds)

| # | Scene | Caption (headline / detail) | Shows |
|---|---|---|---|
| 0 | Title | **Oar Else Crew** / Your character, alive at the table. | Title card |
| 1 | Cloud save **NEW** | **Saved to the cloud. Automatically.** / No save button. Phone, tablet or laptop: sign in and it's all there. Works offline and catches up. | Spotlight on "Saved to cloud" as it flicks to Saving… and back after a change |
| 2 | Chip: Your crew | | |
| 3 | Group inventory **NEW** | **One stash for the whole crew.** / Shared items and purse. Give and take, and everyone sees it straight away. | Inventory → Group, spotlight; Give an item to the group, it appears |
| 4 | History **NEW** | **Every change, by session.** / What happened last game, and who took the rope. | History tab, a day opens, the group side's "by …" |
| 5 | Chip: In a fight | | |
| 6 | HP | **Damage and healing in a tap.** | Type 7, Damage; 4, Heal |
| 7 | Combat **NEW** | **Your turn, tracked.** / Action, bonus action and reaction: tap one to see everything you can do. Spent ones grey out. | Start combat, spotlight on the coins, Action menu |
| 8 | Cast | **Cast a spell; the slot is spent for you.** / Concentration and countdowns are tracked too. | Magic Missile, then Bless with its round countdown |
| 9 | Undo | **Made a slip? Undo.** | Undo |
| 10 | Companion **NEW** | **Your companion takes its turn too.** / Its own hit points, attacks and actions. | Tap Pickle in Whose turn: the card recolours, "Companion turn: Pickle", one of its actions |
| 11 | Next round | **Next round gives it all back.** | Next round, countdown ticks down, End combat |
| 12 | Short rest | **Short rest with your own dice.** / Spend hit dice, pick what comes back. | Short rest dialog with a hit die roll |
| 13 | Chip: Make it yours | | |
| 14 | Themes | **Make it yours.** / Eight themes and your own portrait, per character. | Theme montage, a portrait |
| 15 | Level up | **Level up, step by step.** | Wizard's first step |
| 16 | Journal | **Your session notes, with your character.** | Journal entry |
| 17 | End | **Sign in with the username David gave you.** / niphm.github.io/saltmarsh | End card |

Left out to keep the pace: the Spellbook, the slot diamonds, the Sheet, the Equipped body, companions, Edit mode.
They're still easy to find, and the captions list in the dialog can mention them.

## The work

- `src/lib/data/tour.json`: the new captions (headline + detail, a NEW flag, chapter). The dialog's text list for
  screen readers reads the same file.
- `scripts/record-tour.mjs`: title and end cards, chips, badges, spotlight, theme montage, the new scenes. It still
  runs only against the local stack with the example character and local-only logins, so no real player data appears.
- The card and Sheet say "1-minute tour"; they'll say "the tour" instead.
- Re-record, check it on an iPhone (still open from last time), update SPEC 3.17.

## Decisions (David, 2026-12-09)

1. **Length:** about 80 seconds.
2. **One phone only:** no side-by-side screens; the captions say that others see changes straight away.
3. **Highlights marked NEW:** cloud save, group inventory, History, combat and action tracking, companion management.
   Short rest and Level up stay in, without the badge.
4. **Style:** all of it: title and end cards, chapter chips, NEW badges, spotlight, theme montage. No music.

## Status

- 2026-12-09: plan drafted.
