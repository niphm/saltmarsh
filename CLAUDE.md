# Turnwise v2

This repo is being rebuilt from scratch. The earlier proof of concept was removed on purpose; it is in git history if you need to look at it, but do not restore it.

## Start here
1. Read `docs/SPEC.md`. It is the build spec.
2. Open `prototype/index.html` in a browser and use it. It is the approved design and the reference for behavior and phone layout.
3. Before writing code, ask David the open questions in section 1 of the spec (framework, hosting, which Supabase project, sign-in method, party visibility).

## Ground rules
- D&D 2024 rules.
- GitHub for code, Supabase for auth and data.
- Phone first. Check every screen at about 390px wide.
- Copy the prototype's behavior, not its code structure. It is a single-file throwaway.
- The prototype's cloud save only works inside Claude. Build real persistence on Supabase.
- Do not change or delete anything in an existing Supabase project without asking David first.
- Keep `THIRD_PARTY_NOTICES.md` up to date if you reuse the body outline art.
