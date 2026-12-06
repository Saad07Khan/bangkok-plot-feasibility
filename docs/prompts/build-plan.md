# Prompt: build plan

Paste everything below the line into a fresh session in this repo.

---

Plan the build of the Bangkok plot feasibility tool. Plan only: don't write app code in this session.

## Read first, fully, in this order

1. `docs/brief.md`: sections 3 and 4 are the goal and how it's judged.
2. `CLAUDE.md` and every file in `.claude/rules/`. `engineering.md` holds the code standard and the edge-case list.
3. `docs/tech-stack.md`, `docs/architecture.md`, `docs/implementation-plan.md`, `docs/progress.md`.
4. `docs/rules-table.md`: every rule the engine must apply, with its decisions.
5. `docs/research/libraries.md`: verified API facts and pitfalls. Use these and don't re-derive them. Anything marked "Verify" becomes an explicit task.
6. `docs/research/competitor-research.md`: what to adopt from the tools studied.
7. `docs/acceptance.md`: the test gates, benchmarks and reference plots every iteration must pass. Each iteration's exit gate uses these and doesn't invent new ones.
8. The existing code in `src/` (UI kit, tokens, icons), so the plan reuses it.

## Constraints

- Deadline: 2026-12-08 06:57 UTC. Budget the plan against the hours actually left, and keep the last 4 hours for the break-it pass, deploy and submission.
- The stack is fixed, with no new dependencies. Rule values come only from `docs/rules-table.md`.
- Sessions run in parallel, each with its own agent and git worktree, so the split must give:
  - clear file ownership: no two sessions edit the same file in the same iteration
  - contract-first coupling: shared types in `src/types/` and fixtures in `src/fixtures/` land before any parallel work, and sessions build against fixtures, not each other's unfinished code
  - few sessions per iteration (3 to 4). Split along the real boundaries (geometry, map and draw, render, UI and state), not into one-file sessions.
- Each session is test-first and ends green: test, typecheck, lint, format:check, build.

## What the plan must contain

Write it to `docs/build-plan.md`:

1. **Iterations** (see "Build approach" below), in order, each with:
   - its goal (which brief line it serves)
   - its sessions
   - its exit gate, a demo you can run on port 5173 or a test suite
   - its deliverables, as concrete files and visible behaviour
2. **Per session:**
   - name
   - owned files
   - files it may read
   - the contract types it consumes and produces
   - test list, written as behaviours, including the edge cases from `engineering.md` that fall in its area
   - "Verify" items from `libraries.md` it must settle first
   - done criteria
   - rough hours
   - a ready-to-paste session prompt, which names `.claude/rules/engineering.md` as binding
3. **Contracts:** the exact TypeScript shapes in `src/types/` for:
   - plot (metres, CCW, edges keyed by endpoints, edge kind, road width)
   - rule set
   - floor and envelope (multipolygon per floor)
   - design
   - metrics
   - check (with source clause and margin)
   - engine request and result (request id, transferable buffers)
4. **Merge points:** when worktrees merge, in what order, and the integration test that proves the merge.
5. **Risks:** the top 5, each with the earliest point it can be found and the fallback. Include at least:
   - building-id hiding
   - custom-layer premultiplied alpha
   - drag performance
   - the design-dependent rule classification loop
   - deploy of the worker chunk
6. **Out of scope:** the list from `rules-table.md` decisions, and anything else you cut, each with a one-line reason.
7. **Mapping:** how the plan replaces the unchecked steps in `docs/implementation-plan.md`. Propose the edit and don't apply it.

## Build approach: MVP first, then iterations

Build a thin end-to-end slice first and prove the core works on the deployed URL. Each later iteration makes it deeper and better, and never breaks what already works. Every iteration ends deployed, demoable and green. If time runs out after any iteration, what's deployed is a complete, honest tool.

Starting hypothesis (challenge it if the docs say otherwise):

- **Iteration 0, foundations** (one session):
  - contracts in `src/types/` and fixtures
  - store skeleton
  - Vercel deploy of the empty app
- **Iteration 1, MVP** (parallel sessions on the contracts, then one integration session). The core loop, live, on the real site:
  - draw any polygon
  - pick one road edge and its width
  - one building type (condo)
  - envelope from the road setback, the neighbour setback and the height-from-road rule, per floor
  - FAR and open-space budget
  - one design
  - metrics that reconcile
  - pass/fail checklist with sources
  - all of it in 3D among OSM buildings, updating while dragging
  - plain styling is fine
- **Iteration 2, completeness to the brief:**
  - second design
  - every rule row in `rules-table.md`, including the high-rise and large-building classification, corner plots and per-floor tiered setbacks
  - every building type in the table
  - hide OSM buildings on the plot
  - error states for invalid plots
- **Iteration 3, accuracy and robustness:** the full `engineering.md` edge-case list as tests, then a break-it pass in the app.
- **Iteration 4, finish:**
  - legibility spec
  - tweens
  - client-ready UI from the kit
  - perf check on a normal laptop
- **Iteration 5:** submission.

For each iteration, give:

- what's in and what's explicitly left for later
- the sessions, in parallel where the boundaries allow
- the deliverables
- the exit demo, step by step, on the deployed URL

Iterations change behaviour inside the same modules. Don't plan throwaway code. The MVP's modules are the final modules, kept thin.

## Rules for you while planning

- No code, no edits outside `docs/build-plan.md`.
- If a rule value, API behaviour or scope call is missing, list it under "Open questions for Saad" at the top. Don't guess it.
- Be specific and short. No options menus: one recommended plan.
- End your reply with a table of iterations, deliverables per iteration and exit gate, and say how many sessions in total.
