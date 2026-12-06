# Progress

## 2026-12-06

- Assignment started 06:57 UTC; deadline 2026-12-08 06:57 UTC.
- Researched commercial tools and open-source libraries: `docs/research/competitor-research.md`.
- Decided stack (`docs/tech-stack.md`) and architecture (`docs/architecture.md`).
- Rules research handed to ChatGPT with an official-sources-first prompt. Waiting on results.

- Step 1 scaffold: Vite 8 + React 19 + TS 7 strict, Vitest 4, oxlint + Prettier, all deps pinned exactly. Smoke test written first (failed), app shell added (passes). test, typecheck, lint, format and build green.
- Changed lint from ESLint to oxlint (template default); recorded in tech-stack.md.
- UI kit: `.claude/rules/ui.md` (look, copy rules, sizes from M3, WCAG 2.2 and Apple HIG with links), tokens, 12 components tested first, kit page at `/#kit`. test, typecheck, lint, format and build green.
- Font changed to Exo 2. Outline icon set and grey icon badges on metrics.
- Fixed the Stats test selector. Alerts: tone icon, no left bar, darker error text. Metric values down to title-m. Icons redrawn from Lucide shapes (ISC, `licenses/lucide.txt`). Status chips and card summaries are plain coloured text. Card header divider and more spacing.
- Moved the project out of `maared-gpt-prices` into its own Desktop folder.
- Rules research arrived. Verified MR55 (setbacks, height, open space) in the official consolidated text and filled `docs/rules-table.md`. CP13, MR33/MR50 and BMA44 could not be fetched (403 or timeout), so the zone is not picked yet.
- Saad approved the report's values for those three. Added them to `docs/rules-table.md` as UNVERIFIED. Zone picked: ย.10 (reasons under Decisions).
- Found Internet Archive copies of the Royal Gazette CP13 and the consolidated MR33/MR50. All 13 of those rows match the report; now VERIFIED with page numbers. Only the 4 BMA44 rows stay UNVERIFIED (no archived copy). Source PDFs kept in `private/sources/` (gitignored).
- BMA44 read in the Association of Siamese Architects' copy (official host blocked). All rows match; marked CROSS-CHECKED, plus a new ข้อ 50 road-setback row.

## Next

- Verify the rules research and fill `docs/rules-table.md`.
- Step 1 remainder: public GitHub repo + Vercel deploy (needs Taj's go-ahead).
- Step 2: `projection` (can start before the rules arrive).
