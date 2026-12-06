# Implementation plan

Do one step at a time. Each step: failing test first (where testable), then code, then `test + typecheck + lint + build` green, then tick it and log in `progress.md`.

## 0. Research (blocking for phase 2)

- [x] Rules research returned with sources (ChatGPT prompt)
- [x] Verify each value against its official source; fill `docs/rules-table.md` (BMA44 cross-checked only)
- [x] Choose the zone; record why

## 1. Scaffold

- [x] Vite + React + TS strict; Vitest; oxlint + Prettier; scripts `dev test typecheck lint build`
- [x] Pin deps from `tech-stack.md`; one smoke test passes
- [ ] Deploy empty app to Vercel; public GitHub repo

## 2. Geometry core (pure, TDD)

- [ ] `projection`: lon/lat ⇄ metres; test against Turf geodesic area within 0.1% on real Bangkok polygons
- [ ] `plot`: edges, edge types, validation (self-intersection, min area, no road edge)
- [ ] `setbacks`: per-edge strips; tests: rectangle, concave L, triangle, setback larger than plot → empty
- [ ] `rules`: load zone JSON; tests that every value has a source
- [ ] `envelope`: floor-by-floor area with road-height cut-off; tests on known shapes
- [ ] `metrics`: GFA, FAR, OSR, coverage reconcile exactly
- [ ] `designs`: two typologies inside envelope, capped by FAR/OSR
- [ ] `checks`: pass/fail with margins and source per check

## 3. Engine plumbing

- [ ] Worker + comlink; latest-wins bridge; tests for stale-result dropping
- [ ] Zustand store: inputs, results, selectors

## 4. Map and drawing

- [ ] MapLibre + OpenFreeMap, context buildings extruded
- [ ] terra-draw polygon + edit + validation; road edge picking + road width
- [ ] Hide OSM buildings inside the plot (verify building IDs exist first)

## 5. 3D render

- [ ] Custom layer per `architecture.md`; repaint only on change
- [ ] Envelope mesh + edges; design meshes merged per design; dispose on replace
- [ ] Legibility spec: translucent fills, opaque edges/floor lines, red outside-envelope
- [ ] Perf check: drag at 60 fps on a normal laptop; `renderer.info.memory` stable

## 6. UI

- [ ] Inputs panel, rules table with source links, design cards, checklist, metrics
- [ ] Error states for invalid plots

## 7. Polish

- [ ] Floor-stack and footprint tweens on discrete changes
- [ ] Break-it pass: odd shapes, tiny/huge plots, extreme road widths, rapid edits

## 8. Submission

- [ ] One-pager (written by Taj), setup answers, transcripts linked
- [ ] Submit via MCP `submit_application`; keep receipt ID
