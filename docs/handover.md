# Handover

How to carry the project on from here. Deadline 2026-12-08 06:57 UTC.

## State

- `main` has everything merged and green. Deployed: https://bangkok-plot-feasibility-beta.vercel.app
- Done: drawing (polygon, rectangle, circle, freehand), road edges with widths, ย.10 rules engine in a worker, 3D envelope and two concepts per building type, checks table, design sliders, sample plots, setbacks on the map, concept drawings and pictures, inputs on the left and checks on the right.
- Logs: `docs/progress.md` (what changed), `docs/break-it.md` (edge cases tried), `docs/acceptance.md`.

## Run and check

```bash
npm install
npm run dev -- --port 5174
npm test && npm run typecheck && npm run lint && npm run format:check && npm run build
```

Port 5173 is Saad's own dev server. Lint has one known warning in `src/ui/icons.tsx`. Timing tests can flake when the machine is busy; rerun them alone.

## Deploy (only when Saad says so)

```bash
vercel deploy --prod --yes --name bangkok-plot-feasibility
```

## Worktrees

Kept in `../feasibility-worktrees/` (controls, fixes, engine, map, panels). All of their branches are merged. For a new task:

```bash
git worktree add ../feasibility-worktrees/queue2 -b fix-queue-2 main
```

If the repo folder moves, run `git worktree repair <path>` for each worktree.

## Running Codex

Fresh run, from the repo root:

```bash
cat docs/prompts/sessions/4c-queue-2.md | codex exec -C ../feasibility-worktrees/queue2 -s workspace-write --skip-git-repo-check -o /tmp/queue2-last.md - > /tmp/queue2.log 2>&1
```

- Output goes only to the log, so the terminal looks stuck. Watch it with `tail -f /tmp/queue2.log`.
- To resume after a limit, `codex exec resume --last` needs `-c sandbox_mode='"workspace-write"'`; without it the resume is read-only.
- The sandbox can't write the main `.git`, so Codex can't commit in a worktree. Run the five checks there, then commit by hand, one concern per commit, 2 to 3 plain words.
- Merge with `git merge --no-ff <branch> -m "merge <name>"` on `main`, then rerun the checks.

## Order of remaining work

1. `docs/prompts/sessions/4c-queue-2.md`: edge-click split, red volume and height plane, concept card polish, setback labels, sample select, sticky failing checks.
2. `docs/prompts/sessions/5-submission.md`: `docs/submission.md` and `docs/manual-checks.md`.
3. Saad runs `docs/manual-checks.md` on the deployed URL, approves a deploy, makes the repo public and submits.

## Decisions

Approved by Saad:

- Inputs panel on the left, checks panel on the right, map in the middle.
- Concept pictures from Saad's line art in `public/concepts/`, shown above the live drawing.
- Road height plane drawn as a sloped sheet, and red volume for what breaks a rule.
- Zone ย.10 assumed for every plot, as the brief allows.
- Drop the Difference column and use numeric gap tags beside status (4c fix 15, approved 2026-12-07).
- Concept cards show pictures only; the live line drawing was removed with approval.

Waiting on Saad's yes (don't build without it):

- Zone note with the BMA map link (prompt 4c fix 16).
- A third concept, podium and tower (prompt 4c fix 17).
- Turning off terra-draw midpoint dots, only if drag-only insert isn't possible (prompt 4c fix 1).

## Known limits

- The zone is assumed, not looked up.
- The right of way is the width the user types, not official data.
- Plots are drawn by hand, not snapped to parcels.
- Plots with courtyards (holes) can't be drawn.
- A single click near an edge's middle can still add a corner (prompt 4c fix 1).

## Rules for any agent

- Read `CLAUDE.md`, `AGENTS.md` and `.claude/rules/` first. Rule values come only from `docs/rules-table.md`.
- Test first. Never remove UI without Saad's yes. No new packages. Never read `private/`.
- No AI, Claude or Codex in commits. Don't push, deploy or make the repo public without Saad.
