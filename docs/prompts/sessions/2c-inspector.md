# Session 2c: inspector

Brief lines served: "2+ concepts with pass/fail checks", "rules that apply with sources", "finished". Spec section 1 (desktop layout, inspector) and section 3 (statuses).

Own: `src/panels/**`, `src/ui/**` (new components plus the existing ones you need to extend), `src/panels/fixtureResult.ts` (extend it to two designs, categories, not-evaluated items), and `docs/architecture.md` rows for modules you add. Don't edit `src/App.tsx` except where the panels are listed.

## Order of the inspector, top to bottom

1. **Status row.** Always the same height, so nothing below it jumps:
   - "Passes modeled checks · N to review", or "N checks fail", or the plot issue or engine error in one line
   - nothing for "Updating" (Saad removed it on purpose)
   - when no plot exists: "Draw your plot on the map"
2. **Inputs.** Keep as they are.
3. **Concept switcher.** One card per design, side by side, showing:
   - name, and a fits or fails status
   - GFA, FAR, height, floors and footprint
   - clicking a card calls `selectDesign`, and the selected card is clearly marked
   - `design.note` in plain text when present
   - when neither design fits, one plain line above the cards says so. Never show a failing design as fitting.
4. **Selected design metrics.** The existing metric grid.
5. **Checks, grouped by `check.category`** in this order: zoning, classification, roads, setbacks, height, FAR and open space, fire and access. Each group:
   - is a collapsible section with a heading and counts ("3 pass · 1 fail · 2 to review")
   - opens by default when it contains a failure; otherwise starts closed
   - is a real button with `aria-expanded` and `aria-controls`, usable by keyboard
   - is hidden when it has no checks
6. **Each check row** shows label, actual, required (`limit`), margin and status, plus the existing info tooltip with the rule text and source. Also:
   - the source link opens the official URL in a new tab
   - `suggestion`, when present, sits under the row as a plain line. It is never applied automatically, and there's no apply button in this iteration.
   - `warn` reads "Review", never "Pass"
7. **Not evaluated.** A collapsible section listing `result.notEvaluated` with reason and source, marked "Not evaluated".
8. **Rules panel.** Keep it as is. Saad decides whether it goes.

## Layout

- The side panel width tokens are Saad's choice. Don't change them.
- The panel scrolls on its own.
- Counts and the status row update in place, with no layout jump when results change.
- Stale result: while a newer request is pending, the last result stays visible (no "Updating" text), and no stale flash happens on rapid edits.

## Edge cases to test

- `result` null, `invalid` with each plot issue, an engine error, and ok.
- Zero designs, one design, and two designs where one or both don't fit.
- Selecting a design survives a new result with the same ids.
- Categories with no checks are hidden. A category with only `warn` checks shows "to review" and stays closed.
- Long labels and long margins wrap without breaking the row.
- Checks with and without suggestions.
- An empty `notEvaluated` list hides the section.
- Copy: no em dashes, no numbering, no eyebrows (`.claude/rules/ui.md`).
