# Oar Else Crew

A D&D (2024 rules) character tracker for use at the table: a round tracker for action, bonus action, reaction and movement, casting from the spellbook, hit points, resources, inventory with a self-converting coin purse, an equipped-gear body view, and pets.

Live at https://niphm.github.io/saltmarsh/ (deployed from `main`).

Status: all six build phases are done (Phase 6: audits, polish and the rename). See `docs/SPEC.md` section 1 for the phases and David's decisions.

- `docs/SPEC.md` - the build spec and David's decisions.
- `prototype/` - the approved working prototype (serve the folder and open `index.html`).
- `src/` - the app (Svelte 5, TypeScript, Vite).
- `CLAUDE.md` - instructions for Claude Code.
- `THIRD_PARTY_NOTICES.md` - licenses for reused art and the fonts.

## Running it

```
npm install
npm run dev
```

Then open http://localhost:5173/saltmarsh/. `npm test` runs the rules tests; `npm run build` makes the production build in `dist/`.

The earlier proof of concept that lived in this repo was removed; it remains in git history.
