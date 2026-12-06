---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.tsx'
  - '**/*.test.ts'
---

# Testing

- TDD: write the failing test first, run it, see it fail for the right reason, then implement.
- Tests sit next to the code: `foo.ts` → `foo.test.ts`.
- Geometry tests use shapes with hand-checkable answers (rectangles, L-shapes, triangles) and assert areas to 0.01 m².
- Rule tests read values from the zone JSON, never re-type numbers in the test.
- Cover edge cases the reviewers will try: concave plots, setbacks that consume the plot, zero/negative inputs, very narrow roads.
- Don't mock geometry. Mock only the worker boundary and the map.
- A step is done only when `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` all pass.
