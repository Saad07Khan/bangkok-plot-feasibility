# Bangkok Plot Feasibility

Browser tool: draw a plot in Bangkok, mark the road it faces, pick a building type, and see the rules that apply, the 3D envelope the building may fill, and 2+ concept designs with pass/fail checks, on the real site, updating live.

Brief: `docs/brief.md`. Deadline: 2026-12-08 06:57 UTC.

## Read first

- `docs/tech-stack.md`: decided stack. Don't add dependencies outside it without asking.
- `docs/architecture.md`: what each module is for. Update it when you add or move a module.
- `docs/implementation-plan.md`: do the next unchecked step only.
- `docs/progress.md`: log what changed after each step.
- `docs/rules-table.md`: the only source of rule values.

## Commands

- `npm run dev`: local app
- `npm test` (`npm run test:watch` while working)
- `npm run typecheck` · `npm run lint` (oxlint) · `npm run format:check` · `npm run build`
- UI tests start with `// @vitest-environment jsdom`; everything else runs in node.

## Non-negotiables

- Test-driven: write the failing test first, then the code. No step is done until tests, typecheck, lint and build pass.
- Every rule value comes from `docs/rules-table.md` with its source clause. Never invent or "typical" a value; if it's missing, stop and ask.
- All geometry runs in local metres (see `src/geometry/projection.ts`), never lon/lat degrees or raw Mercator.
- React never touches three.js objects. The engine reads the store through `subscribe`.
- Never remove existing UI or behaviour without asking.
- One-line comments only, and only when the reason is non-obvious.
- No AI or Claude mentions in commits or PRs.
