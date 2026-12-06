# Progress

## 2026-12-06

- Assignment started 06:57 UTC; deadline 2026-12-08 06:57 UTC.
- Researched commercial tools and open-source libraries: `docs/research/competitor-research.md`.
- Decided stack (`docs/tech-stack.md`) and architecture (`docs/architecture.md`).
- Rules research handed to ChatGPT with an official-sources-first prompt. Waiting on results.

- Step 1 scaffold: Vite 8 + React 19 + TS 7 strict, Vitest 4, oxlint + Prettier, all deps pinned exactly. Smoke test written first (failed), app shell added (passes). test, typecheck, lint, format and build green.
- Changed lint from ESLint to oxlint (template default); recorded in tech-stack.md.

## Next

- Verify the rules research and fill `docs/rules-table.md`.
- Step 1 remainder: public GitHub repo + Vercel deploy (needs Taj's go-ahead).
- Step 2: `projection` (can start before the rules arrive).
