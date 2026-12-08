# UI/UX improvement plan

David's brief (2026-12-08, from feedback he collected and trimmed): improve usability, visual hierarchy and the phone experience for use during play. An enhancement, not a redesign. This file keeps the brief, the findings and the decisions, and tracks progress, so the work can carry on across sessions.

## Ground rules from the brief

- Work in phases, in order. For each: inspect, name the files, describe the change, implement, test, then **report to David before starting the next phase**.
- Preserve all existing functionality, character data and cloud sync. No new dependencies, no major architecture changes.
- Every change works in all eight themes. Phone first (iPhone, including small screens), then desktop.
- Touch targets at least 44px. Readable text, enough contrast, clear interactive states; don't rely on colour alone.
- No changes outside this scope without asking first.
- Validation after each phase: phone and desktop sizes, all eight themes, existing characters intact, cloud sync works, interactions, no overflow/clipping/overlap, console clean, then a summary with known limitations.
- Project rules still apply (CLAUDE.md): rules math in `src/lib/rules/` with tests; one branch and PR per phase; merge only with David's OK.

## Phase 1: high-priority usability

1. **Compact combat tracker.** Keep the expanded tracker as it is. Add a compact mode: one short horizontal panel showing the round, whether Action, Bonus action and Reaction are available or spent, movement left, and a way to expand. Manual collapse and expand; optionally auto-collapse when scrolling down and expand when appropriate, without overriding the player's manual choice. Always reachable during play; must not cover important content.
2. **HP visualization.** Keep the horizontal bar. Make current and maximum HP easy to pick out. Health-state colours by percentage: above 60% healthy, 30 to 60% caution, below 30% danger, 0 critical. The same functional colours in every theme. Readable at every size; HP controls easy to reach. Don't change HP calculations.
3. **Action economy indicators.** A/B/R coins: available clearly active, spent clearly muted. Consistent everywhere, clear in every theme. Keep marking spent and reset on Next round. Subtle feedback when spent or restored.
4. **Tab bar.** Keep the horizontal tabs (Actions, Spellbook, Inventory, Equipped, Companions, Sheet). The selected tab is always clear; the bar scrolls the selected tab into view; it shows when more tabs are off screen; labels aren't cut off confusingly.

## Phase 2: gameplay efficiency

5. **Quick-access consumables** on the Actions screen: name, quantity, Use. Using one decrements the existing inventory item (no duplicate records); Use disabled at 0. Consider letting players choose which appear.
6. **Spellcasting feedback.** After a cast, say what happened: the spell, which slot, free cast, sorcery points, action or bonus action spent, concentration started or replaced. Update the tracker and counts immediately. Clear message when a cast can't be paid for. Prevent double casts from rapid taps. Don't interrupt play. Don't assume every spell uses a slot or an action.
7. **Favorites.** Star spells, abilities, items and consumables; show favourites in an easy-to-reach section of play. Persist per character in the character data; no duplicate records. Supplements existing sections.

## Phase 3: visual refinement

8. **Character overview layout.** Identity first; HP and combat stats prioritised; less wasted space; better portrait/stats balance; related stats grouped; controls sized for phones. A more compact placeholder when there's no portrait. Remove nothing.
9. **Secondary text contrast** in all eight themes (descriptions, labels, metadata, resource descriptions, disabled controls) while keeping four levels distinct: primary, secondary, metadata/labels, disabled.
10. **Empty states.** Missing portraits, empty equipment slots, empty inventory sections, no concentration, empty reactions, no companions: concise text, consistent placeholder style, subtle icons where useful.
11. **Spacing and card density**, especially Actions and Spellbook: spacing, padding, button sizes, radii, wrapping, alignment. More compact without shrinking text or touch targets.

## Findings (Phase 1 inspection)

- Combat tracker: `src/components/CombatCard.svelte`, a `position: sticky` section (SPEC 3.4 "Sticky at the top while scrolling"). On a 390x844 phone it is about 136px tall in combat (16% of the screen), taller with the Active row or companions. Contents: round title, actor switch (with companions), three coins, Next round/End (or Start combat), movement bar with -5/+5 ft, Active effects row, round log (hidden on phones). In a companion's turn it recolours and docks the companion card beneath.
- Coins: `src/components/Coin.svelte`; states from `coinView()` in `src/lib/rules/menu.ts`: `lit`, `more` (mid-attack), `spent`, `none` (no bonus options). Spent is hollow with a dashed edge and struck label; a flip animation plays on spend. On phones the sub-label is hidden except for `more`.
- HP bar: `src/components/CharacterHeader.svelte` with `hpView()` in `src/lib/rules/hp.ts`; band from `hpBand()` in `src/lib/rules/companions.ts` (also used by `CompanionCard.svelte`): low at 25% or less, mid at 50% or less (SPEC 3.3 "amber at half, red at a quarter"). Bar colours are theme tokens `--good`, `--warn`, `--bad` (`.bar i`, `.mid`, `.low` in `src/styles/base.css`); the label is a pill in the bar.
- Themes: `src/styles/themes/*.css`, 13 tokens each; `src/styles/themes.test.ts` checks tokens and WCAG AA contrast. Dark themes' good/warn/bad differ slightly (Azrael's coral red, Lighthouse's orange warn); Sailcloth needs darker versions for contrast on light backgrounds.
- Tabs: `src/components/Tabs.svelte`, an ARIA tablist in a plain `overflow-x: auto` flex row; selected = ink colour + 3px accent underline. No scroll-into-view, no overflow cue. `app.tab` resets to Actions on switching character.
- Device-only settings live in `src/lib/state/storage.ts` under `turnwise.v2.*` keys.

## Phase 1 decisions

- **Tracker behaviour.** Full at the top of the page. Once scrolled past, a one-line bar sits at the top of the screen (auto-collapse), covering the full card as it scrolls away underneath. Tap the round title (with a chevron) to open the full tracker; it stays open while scrolled until closed, and returns to automatic at the top. Closing it by hand keeps it compact everywhere, remembered on this device, until opened again. In a companion's turn it stays full (the docked card relies on it).
- **No layout jumps.** In automatic mode the full card stays in the page flow (not sticky) and the compact bar is a separate zero-height sticky element, so collapsing never moves the content under the player's finger. When opened while scrolled, the full card becomes sticky again (same footprint, no jump).
- **Compact bar contents:** round title button (expands), the three coins at a small size (still 44px targets, still open the coin menu), movement left ("30 ft"). Mode logic is a pure, tested function; labels come from the rules engine.
- **HP:** new thresholds above 60% / 30 to 60% / below 30% / 0, shared with companions; a "Down" state at 0 with a text cue, not colour alone. Current HP shown larger than max. Dark themes share one green, amber and red; Sailcloth keeps darker matching hues; a test keeps them consistent.
- **Coins:** stronger lit state (filled plus soft ring), spent state muted and hollow with "Spent" shown on phones too, a short restore pulse; reduced-motion respected.
- **Tabs:** selected tab gets a tinted background as well as the underline; the strip scrolls itself (horizontally only, never the page) to show the selected tab; edge fades show more tabs off screen.

## Findings (Phase 2 inspection)

- Consumables are items with `consumable: true` (`src/lib/model/types.ts`), used with `useItem()` in `src/lib/rules/use.ts` (spends the coin and one of the item). They are listed only on the Inventory tab (`InventoryTab.svelte`, `inventoryView()` in `items.ts`) and in the coin menu's "Use an item" group. The players have 0 or 1 consumables each today.
- Casting: `castSpell()` in `src/lib/rules/spells.ts` spends the slot and coin, sets concentration and effects, and returns a toast message such as "Cast Bless, 1st level slot. Dropped Hold Person." It doesn't say which coin was spent or how many slots are left. Free casts and sorcery points are abilities linked to resources (`useAbility()`, "Used X (N R left)."). Messages show in the toast with Undo (`Toast.svelte`, `app.run()`).
- Nothing stops a quick double tap from casting twice: each tap runs `castSpell` again.
- No favourites exist. Abilities, spells and items are separate arrays on the character; `normalize()` in `src/lib/model/character.ts` keeps only known fields, so new fields must be added there.

## Phase 2 decisions

- **Consumables on the Actions tab.** A Consumables section near the top of the Actions tab: name, what using it takes, how many are left, and Use (the same `useItem`, so the count on the Inventory tab is the same record; Use is disabled at 0). Every consumable shows by default; a "Show on the Actions tab" box in the item's edit form hides one. Stored as `quick` on the item (default on).
- **Favourites.** A star button on rows in the Actions, Spellbook and Inventory tabs (44px target, `aria-pressed`). Starred things appear in a Favourites section at the top of the Actions tab with their usual button (Use, Cast, Equip). Stored as `fav` on the ability, spell or item, so it syncs with the character; nothing is copied. A starred consumable shows under Favourites instead of also under Consumables. Starring says so in the toast (with Undo).
- **Cast feedback.** The toast after casting says the spell, the slot used and how many of that level are left (or cantrip, or ritual), which coin was spent (only in combat, and only for costs that use one), and concentration started or replaced. Abilities say the resource spent and what's left (free casts, sorcery points) and the coin. Items say how many are left and the coin. Failures say what's missing.
- **No double casts.** The same Cast or Use tap within 0.8 seconds is ignored (app state, with a test).

## Status

- [x] Phase 1 (branch `ui-phase-1`): 1 tracker, 2 HP, 3 coins, 4 tabs, validation (390px and 360px phones, 1280px desktop, all eight themes, local sync, console), PR. Reported to David; waiting for his OK to merge and to start Phase 2.
- [x] Phase 1 merged (PR #11) and live, with David's OK (2026-12-08).
- [x] Phase 2 (branch `ui-phase-2`): 5 consumables, 6 cast feedback, 7 favourites, validation (390px phone, 1280px desktop, themes, local sync, console), PR. Reported to David; waiting for his OK to merge and to start Phase 3.
- [ ] Phase 3: waiting for David's go-ahead after the Phase 2 report
