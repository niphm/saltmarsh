# Saltmarsh

A D&D 2024 character tracker for use at the table, phone first. David named it "Saltmarsh" on 2026-12-10 (it was "Oar Else Crew" from Phase 6); the name lives in `src/lib/config.ts` and `index.html`. "Turnwise" was the working name and is still in the storage keys (`turnwise.v2.*`), the portrait cache and the local Supabase project id. Keep those as they are, or saved characters and sign-ins are lost.

The earlier proof of concept was removed on purpose; it is in git history, but do not restore it.

## Start here
1. Read `docs/SPEC.md`. It is the build spec. Section 1 records David's decisions (stack, hosting, Supabase project, sign-in, party visibility) and the build phases. Don't re-ask them.
2. The approved design is `prototype/index.html`. Serve the folder (the `prototype` entry in `.claude/launch.json`) and use it at about 390px wide. Copy its behavior and look, not its single-file code structure.

## Ground rules
- D&D 2024 rules.
- GitHub for code, Supabase for auth and data.
- Phone first. Check every screen at about 390px wide, then desktop, before calling a phase done.
- Do not change or delete anything in an existing Supabase project without asking David first. Never touch the `saltmarsh-dm` project.
- Players can't sign themselves up: David creates each login in the Supabase dashboard, and sign-ups stay off.
- Merging to `main` deploys to the live site. Only merge with David's explicit OK.
- Keep `THIRD_PARTY_NOTICES.md` up to date (the body outline art and the self-hosted fonts).

## Commands
- `npm run dev` (http://localhost:5173/saltmarsh/), `npm run build`, `npm run preview`
- `npm run typecheck` (svelte-check, fails on warnings), `npm test` (Vitest)
- `node scripts/record-tour.mjs [id…]` re-records the how-to videos and their scene times (`--frames` for screenshots only); needs the local stack, `npm run dev` and Chrome (see SPEC 3.17)
- Local Supabase: `npx supabase start` plus a gitignored `.env.local` (see `supabase/README.md`). Test sign-in and sync there; never make test accounts on the live project.
- CI (`.github/workflows/deploy.yml`) runs typecheck, tests and build on every PR and push, and deploys `main` to GitHub Pages.

## Layout
```
src/lib/model/     character types, normalize(), the example character
src/lib/rules/     the rules engine: pure functions, unit-tested (*.test.ts beside them)
src/lib/data/      static data (the body outline art; see THIRD_PARTY_NOTICES.md)
src/lib/state/     app state (runes), undo, toast, dialogs, local persistence
src/lib/cloud/     Supabase: client, usernames, cloud save (sync.ts, merge.ts), portraits in Storage, group inventory, history, admin
src/components/    Svelte components
src/styles/        base.css (shared tokens and controls), themes/*.css (one file per theme)
prototype/         the approved design (reference only, not built)
docs/SPEC.md       the build spec
supabase/          migrations and the local stack config; README.md covers sign-in settings, creating logins, loading characters and password resets
characters/        players' characters as JSON, made from their sheets (gitignored: the repo is public); checked by npm test
scripts/           character-sql.mjs prints the SQL that loads a character into a player's account; record-tour.mjs records the how-to videos, mp4-faststart.mjs makes the recording seekable
public/tour/       the how-to videos and their thumbnails
public/sw.js       retires the old proof of concept's service worker in browsers that still have it; keep it
```

## Architecture rules
- Components never do rules math. Coin states, menu contents, warnings, cast options, effect countdowns and every number on screen come from `src/lib/rules/`. If a screen needs something new, add it to the rules engine with a test.
- Rules functions take a draft character and change it, returning `{ ok: true, message? }` or `{ ok: false, error }`. App state clones the character, runs the function, and commits only on success. That gives one-level Undo for free.
- Character state is held with `$state.raw` and replaced, never deep-mutated in place. Don't put `$state` proxies into storage (use plain objects).
- Every trackable thing is data (resources, actions, spells, items). No feature-specific code like "if Rage then...".
- Themes are CSS custom-property sets in `src/styles/themes/`, one file per theme, applied with `data-skin` on `<body>`. No per-theme component changes.
- Tap targets at least 44px on phones, without making the compact rows look bigger (expand the hit area instead).

## Conventions
- Small commits with conventional-commit messages (`feat:`, `fix:`, `test:`, `chore:`, `ci:`, `docs:`, `refactor:`).
- One branch and pull request per build phase.
