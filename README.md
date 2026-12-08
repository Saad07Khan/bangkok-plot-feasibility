# Bangkok Plot Feasibility

Draw a plot in Bangkok, mark the road it faces, pick condo or house, and see the rules that apply, the 3D envelope, and two concept designs with pass/fail checks, live on the real map.

Live: https://bangkok-plot-feasibility-beta.vercel.app

## Run

```bash
npm install
npm run dev
```

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`.

## Scope

- One zone, ย.10, done properly. Every rule value comes from `docs/rules-table.md` with its source clause.
- The plot is checked against BMA's ย.10 outlines; rules not computable from the inputs are listed as "Cannot assess" or "Not evaluated", never passed.
- Stack: Vite, React, TypeScript, Zustand, MapLibre with OpenFreeMap, three.js, a web worker for geometry.

## Docs

`docs/brief.md`, `docs/architecture.md`, `docs/tech-stack.md`, `docs/rules-table.md`, `docs/progress.md`.
