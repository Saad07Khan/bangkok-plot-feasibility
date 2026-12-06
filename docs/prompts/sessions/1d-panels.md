# Session 1d: panels on test data

Own: `src/panels/**`, plus the layout in `src/App.tsx` and `src/App.module.css`. Keep the existing `#kit` route in `src/main.tsx` working.

Use only the existing UI kit in `src/ui/` (Card, NumberField, SegmentedControl, Select, Stat/Stats, StatusChip, Checklist, RulesTable, Alert, Button, icons) and the tokens. Follow `.claude/rules/ui.md` for copy and layout: side panel 360 px at expanded, 412 px at large; no em dashes; no numbering; no eyebrows.

Build, test-first, against a fixture store. Create `src/panels/fixtureResult.ts` holding a hand-made `EngineOk` for plot A, using the contract types.

- **`InputsPanel`:**
  - building type: a segmented control with condo and house
  - road width: a number field in metres for the selected road edge
  - a remove-road action
  - the zone shown as "Zone ย.10" with a short assumption note
  - the floor height shown as an assumption: 3.0 m
- **`RulesPanel`:** the rules table from `result.rules`, each with value, clause, status and a source link.
- **`DesignPanel`:** the selected design's metrics as Stats with their icons, and its checklist from `checks`, mapping pass, fail and warn to StatusChip. The margin shows as the detail.
- **`StatusPanel`:**
  - invalid-plot issues as a plain Alert per issue, in short human copy
  - an engine error Alert
  - a quiet pending state
  - an empty state before any plot: "Draw your plot on the map"
- **`App.tsx` layout:** the map area (an empty div with a test id, for session 1e to fill) and the side panel holding the panels. React reads the store with `useStore(appStore, selector)`. Use `useShallow` or primitive selectors; no new object per render.

Tests, in jsdom:

- each panel renders the fixture values
- changing inputs calls the store actions
- each `PlotIssue` has copy
- no em dashes in copy
