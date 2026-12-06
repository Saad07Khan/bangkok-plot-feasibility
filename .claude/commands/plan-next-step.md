---
description: Pick the next unchecked step, plan it test-first, implement, verify, log.
---

1. Read `docs/implementation-plan.md` and `docs/progress.md`. Take the first unchecked step only. $ARGUMENTS
2. State the step, the files you'll touch, and the tests you'll write first.
3. Write the failing tests; run them and confirm they fail for the right reason.
4. Implement the smallest change that passes.
5. Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`. Fix until green.
6. Run the `reviewer` agent on the change and fix what it finds.
7. Tick the step, update `docs/architecture.md` if modules changed, and add a dated entry to `docs/progress.md`.
8. Stop and report. Don't start the next step.
