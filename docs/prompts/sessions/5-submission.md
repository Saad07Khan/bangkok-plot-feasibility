# Iteration 5: public deploy check and submission doc

You work in the main checkout on `main`. You only read code here. You write two docs.

Read first:

- `docs/brief.md`, especially sections 3 to 5
- `docs/acceptance.md`, `docs/break-it.md`, `docs/progress.md`, `docs/handover.md`, `docs/research/master-spec.md` section 5

Tasks:

1. **Write `docs/submission.md`** following the brief's section 5. Cover:
   - what the tool does
   - how to use it, in 4 steps
   - the stack, and why it was chosen
   - accuracy: rule sources, the one zone ย.10, and what is checked versus listed as not evaluated
   - known limits:
     - the zone is assumed and not detected
     - the right of way is assumed from the user's width
     - plots are hand-drawn, not snapped to cadastre parcels
     - courtyard input is unsupported
     - a browser was not checked by the agents
   - next steps: zone boundary data, official right-of-way and widening lines, cadastre snapping, more zones
   - Use short plain sentences. No em dashes.
2. **Write `docs/manual-checks.md`** for Saad to run on https://bangkok-plot-feasibility-beta.vercel.app in a signed-out private window. Give concrete steps and the expected result for:
   - drawing each shape
   - picking roads
   - sample plots
   - sliders
   - layers
   - 2D and 3D
   - undo and redo
   - invalid plots
   - house versus condo
3. Don't deploy, push or submit. Saad submits himself.

Final message: the two file paths and anything in the brief you could not cover.
