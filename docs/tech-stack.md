# Tech stack

Decided 2026-12-06. Changes need a reason recorded here. Exact versions are pinned in `package.json`.

Toolchain as installed: Node 25, Vite 8, TypeScript 7 (strict, `noUncheckedIndexedAccess`), Vitest 4, React 19, three 0.187, maplibre-gl 6.21.0.

| Layer             | Choice                                                                                                | Why                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Build             | Vite + TypeScript (strict)                                                                            | Static output, fast dev loop                                                                                |
| UI                | React, own components, plain CSS modules, Exo 2 (Google Fonts)                                        | Client-ready polish without a component library. Tokens and sizes: `.claude/rules/ui.md`                    |
| State             | Zustand, one store                                                                                    | Single source of truth; engine subscribes without React re-renders                                          |
| Map               | maplibre-gl, pinned to an exact 6.x (fallback 5.24.1)                                                 | Open source, custom 3D layers. v6 uses named imports                                                        |
| Basemap + context | OpenFreeMap (`tiles.openfreemap.org`), `building` layer extruded by `render_height`, filter `hide_3d` | Free, no key, real surrounding buildings                                                                    |
| Plot drawing      | terra-draw + terra-draw-maplibre-gl-adapter                                                           | Polygon draw/edit; built-in `ValidateNotSelfIntersecting`, `ValidateMinAreaSquareMeters`                    |
| 3D                | three.js (vanilla) in a MapLibre custom layer                                                         | Shares map camera and depth; full control of the render loop                                                |
| Geometry          | clipper2-ts                                                                                           | Offsets (incl. open paths) and booleans for per-edge setbacks and height cut-offs                           |
| Worker            | Web Worker + comlink                                                                                  | Geometry off the main thread; transferable Float32Arrays                                                    |
| Tests             | Vitest                                                                                                | TDD for rules, geometry, metrics                                                                            |
| Lint/format       | oxlint + Prettier                                                                                     | oxlint is the Vite template default (changed from ESLint 2026-12-06): much faster, same rules for our needs |
| Hosting           | Vercel (static), public GitHub repo                                                                   | No login; submit tool must open both links                                                                  |

## Not used, on purpose

- Google Maps / Mapbox: keys, quotas, billing risk on a public link.
- react-three-fiber, react-three-map, maplibre-gl-three: extra layer between us and the render loop.
- shadcn/ui or other component kits: own components.
- Backend: everything runs client-side.

## Sources for these choices

`docs/research/competitor-research.md`.
