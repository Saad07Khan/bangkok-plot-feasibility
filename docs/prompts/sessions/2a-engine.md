# Session 2a: engine

Brief lines served: "accurate", "2+ concepts with pass/fail checks", "any plot shape". Spec sections 2, 3, 4 and 5.

Own: `src/geometry/**`, `src/worker/**`, `src/rules/**` (add data files, never change an existing value), and `docs/architecture.md` rows for modules you add.

## Two distinct concepts

`EngineOk.designs` always has two entries: `concept: 'low-rise'` and `concept: 'tower'`, in that order, with stable ids `low-rise` and `tower`.

- **Low-rise block:** height below the high-rise threshold and floor area below the extra-large threshold. Read both from the rules (`high-rise`, `extra-large`), never re-type them. It uses the ordinary (not high-rise) setbacks, so its ground envelope differs from the tower's. It is wider and shorter.
- **Tower:** high-rise class rules (6 m from every edge, road access, fire road, high-rise open space). It is slimmer and taller, up to the road-height limit and the FAR cap.
- **Footprint cap for both:** open ground of at least the largest applicable open-space requirement. Apply each requirement separately with its own base: 30% of land (BMA44 ข้อ 52(1), and MR33 ข้อ 6 for high-rise), 4% of GFA (zone OSR) and 30% of the largest floor (MR55 ข้อ 33(1)). OSR depends on GFA, so solve the dependency rather than guessing it. A design must not fill to the FAR cap and then fail open space.
- **FAR is a floor-area cap, not a height cap.** Stop adding floors when GFA reaches 8 × land, the cap from the rules. The last floor may be partial only if it is still a real floor plate inside the envelope. Otherwise drop it.
- **Classify each design from its own height and floor area**, apply that class's rules, and re-check. If the low-rise design crosses a threshold, reduce it until it is below. If that's impossible, keep it, set `fits: false` and give `note` in plain words. Never silently cap.
  - Handle class oscillation explicitly: a design whose class changes its own setbacks, so that it flips back. Use a bounded number of passes. If it doesn't settle, say so in `note`.
- **`fits`** is true only when no check fails. Checks with `warn` (needs review) don't block it, but they never count as a pass.
- **Distinct:** the two designs must differ in floor geometry, not just colour. If the plot is too small for both to differ, or neither fits, say why in each `note`. Never present a failing design as fitting.
- **House** (`buildingType: 'house'`): today `pickRules` throws "House rules are scheduled for iteration 2", and the app shows "engine stopped". Implement the house rules already in the rules table and fixture F (2 storeys under 8 m: 1 m clear space, 2 m side setbacks with openings, open space 30% of land).
  - House concepts: `low-rise` is the 2-storey house within the house rules. `tower` is the tallest house the rules allow (3 storeys or more crosses into the over-2-storey or over-8 m road tier and the 3 m side setback). Show that change in `note`.
  - Fixture F must pass.

## Correctness fixes from the spec

- **Frontage (MR33 ข้อ 2):** don't sum disconnected road edges. Frontage is the longest continuous chain of qualifying road edges, adjacent edges sharing a vertex, each at least the required width. Report the chain length.
  - A failure shows the exact shortfall. It never blocks the envelope.
  - Equality at 12 m passes. Test 11.99 and 12.
- **Side setbacks (BMA44 ข้อ 54):** storey-based as well as height-based. Floors 1 and 2, up to 9 m: 2 m. Floor 3 and up, or over 9 m: 3 m. Compute per floor, so the setback polygon changes at floor 3. Read `storeysThrough` and the heights from the rule. Check whether this is already done; if so, add the tests that prove it.
- **Corner plots (MR55 ข้อ 46, ข้อ 45):** keep the approved "nearest road per point" height rule. With two or more road edges, add a `warn` check that the wider-road exception may apply, with its source.
- **Road width tiers:** test exactly on 6, 10 and 20 m and just below each, following the clause wording. Zero, negative and NaN widths stay plot issues, not engine crashes.
- **High-rise road access over 30,000 m² GFA:** an 18 m road is required. Test at 30,000 and just above.
- **Thresholds:** 9, 15 and 23 m, and 2,000, 10,000 and 30,000 m². Test equality and just above and below for each.

## Road strips (`EngineOk.roads`)

For each road edge, a `RoadStrip` in local metres:

- `strip`: the assumed right of way, from the plot edge outward, away from the plot interior, by `widthM`.
- `centreline`: the line at `widthM / 2`.
- Changing the width moves the far boundary and centreline. The plot never moves or changes size.
- Concave plots: an outward strip can overlap the plot's own land. Clip it so it never covers the plot.
- Corner plots: two strips may overlap at the corner. Keep both strips; frontage isn't double counted.
- The height limit uses the far boundary of the nearest road, H ≤ 2 × (W + x), as today.

## Not evaluated (`EngineOk.notEvaluated`)

These rules apply but aren't modelled. Each entry gets a plain reason and its source:

- parking (BMA44 ข้อ 83 to 84)
- EIA (80 rooms or 4,000 m² usable area; list it when GFA reaches 4,000 m²)
- aviation zones
- waterway setback (MR55 ข้อ 42)
- corner chamfer (BMA44 ข้อ 51, only with two or more roads)
- rooftop evacuation 10 × 10 m (MR33 ข้อ 29, high-rise only)
- fire technical provisions (MR33 ข้อ 23 to 28)
- FAR bonuses (CP13 ข้อ 52 to 57; not assumed)

Take sources from Appendix A. Put them in a new `src/rules/not-evaluated-y10.json` with `status: 'UNVERIFIED'`. Never give them a pass. Parse that file once, at the boundary.

## Suggestions (`Check.suggestion`)

Set one on failing checks where the spec gives a calculation:

- FAR excess = max(0, GFA − cap × land): "Reduce floor area by X m²".
- Height: actual minus permitted.
- Road access: the exact shortfall. Never suggest widening a road.

## Checks

- Every check has `category` (see `CATEGORIES` in `checks.ts`). A new check id needs a category, or it throws.
- `meshes.designs[i]` matches `designs[i]`.
- Floors with holes, multipolygon floors and empty envelopes all work. `triangulate.ts` now uses three.js `ShapeUtils`. Leave it, and note it in your final message.

## Edge cases to test

- Each must give two designs, or a plain note:
  - fixtures A to F
  - concave L, waisted (split envelope), very thin
  - tiny (under 50 m² is rejected upstream)
  - huge (a district: keep it under about 300 ms; say what it measured)
  - setback larger than the plot
- Neither concept fits: both notes say why, `fits` is false for both.
- Sum of floor areas equals GFA to 0.01 m² for each design. FAR, OSR and coverage reconcile.
- Classification matches each design's own height and area.
- Building type switched: house and condo give different rules and designs.
- Keep `run` for plot A under the existing 30 ms test, or say what changed.
