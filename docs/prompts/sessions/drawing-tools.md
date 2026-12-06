# Session: drawing toolbar

Brief lines served: "any plot shape" and "live". Saad asked for a drawing toolbar with these buttons: select, the plot shapes we support, undo, redo and delete.

Own: `src/map/**`, `src/state/store.ts` (history actions only), `src/App.tsx` and `src/App.module.css` (toolbar placement only), new files under `src/ui/` for the toolbar, and new icons in `src/ui/icons.tsx`. Update `docs/architecture.md` for any module you add.

## Toolbar

- One row at the top left of the map. Groups: [Undo] [Redo] [Delete], then [Select] [Polygon] [Rectangle] [Circle] [Freehand].
- Only shapes that make a plot. No point, line, polyline or marker: a plot is an area. No locate button.
- Mode buttons are text buttons; undo, redo and delete are icon buttons with `aria-label`. Lucide shapes (ISC) in `src/ui/icons.tsx`, following the existing `Icon` wrapper.
- The active mode shows as pressed (`aria-pressed="true"`) with a visible state. Disabled buttons use `disabled`: undo with no history, redo with nothing to redo, delete with no plot, select with no plot.
- Follow `.claude/rules/ui.md`: tokens only, our own components, 40px targets (44px on touch), radius 8px, never pill-shaped, no em dashes in copy.
- Keep the hint line, and change its text per mode:
  - Polygon: "Click to place each corner. Click the first corner to close the plot."
  - Rectangle: "Click one corner, then the opposite corner."
  - Circle: "Click the centre, then click to set the radius."
  - Freehand: "Click, then move to draw. Click again to close the plot."
  - Select: "Click an edge to mark the road. Drag a corner to reshape the plot."
- Keep the existing "Draw a new plot" button. Removing it needs Saad's yes, so leave it and say in your final message that the Polygon button now does the same job.

## Shapes

- Polygon, rectangle, circle and freehand all produce one plot ring in the store, through the same path as today (`ringFromGeoJSON`, `rematchRoads`, edge keys from `src/geometry/plot.ts`).
- Use terra-draw's own modes (`TerraDrawRectangleMode`, `TerraDrawCircleMode`, `TerraDrawFreehandMode`). Read their `.d.ts` in `node_modules/terra-draw/dist/modes/` for options; don't guess.
- Every shape runs the same validation as polygon: not self-intersecting, at least 50 m². The message shows the same way as today.
- After any shape finishes, switch to select mode and select the plot, as polygon does today. A finished rectangle, circle or freehand plot must then be editable in select mode like a polygon: drag corners, insert midpoints, delete corners. If terra-draw can't edit a circle or rectangle as a free polygon, re-add the finished ring as a polygon-mode feature and remove the original.
- Circle: pick a step count that keeps the shape smooth and each edge long enough to click as a road at zoom 16 to 18. Name the constant and give the reason in a one-line comment.
- Freehand: set `minDistance` so the ring has no duplicate or near-duplicate points; collinear runs are fine.

## One plot at a time

- Starting any shape while a plot exists keeps the old plot on the map until the new shape finishes. Then the new one replaces it, its roads start empty, and the old plot can come back with undo.
- Escape while drawing cancels the unfinished shape and keeps the existing plot.
- Switching tool mid-drawing cancels the unfinished shape.
- An invalid finish (crossing, too small) leaves the previous plot in place and shows the reason.

## Delete

- Delete removes the plot. It also clears the roads, the selected road and the result (`setPlot(null)` already clears the result through the bridge), and leaves the tool in polygon mode.
- Delete or Backspace in select mode with the plot selected does the same. It doesn't fire while focus is in a text field.
- Delete can be undone.

## Undo and redo

- History lives in the store, because roads live there and terra-draw doesn't know them. One entry is a `PlotInput | null` snapshot (ring and roads).
- Record an entry when:
  - a shape finishes
  - a corner drag ends (not on every move)
  - a corner is inserted or deleted
  - a road is added or removed
  - the plot is deleted
  - a road width changes. Consecutive width edits to the same road merge into one entry.
- Building type isn't plot history. Leave it out.
- Undo and redo restore ring and roads together. The map must then show the restored ring: the draw layer follows the store, with no feedback loop. A restore must not record a new entry.
- A new action after an undo clears redo.
- Cap history at 100 entries; name the constant.
- Shortcuts: Cmd+Z or Ctrl+Z undoes; Shift+Cmd+Z, Shift+Ctrl+Z or Ctrl+Y redoes. None of them fire while focus is in a text field.
- The selected road: keep it if the restored plot still has it, else clear it.

## Edge cases to test

- Each shape writes a valid ring; rectangle, circle and freehand each give an edge key set that round-trips through `edgeKey`.
- A road picked on a rectangle edge survives a corner drag, and an undo of that drag.
- A road picked on a circle edge works, and the edge is long enough to pick.
- Drawing a new shape over an existing plot, then undo: the old plot and its roads return.
- Escape mid-draw, and switching tool mid-draw: the old plot is unchanged and no history entry is added.
- A crossing freehand stroke is rejected and the old plot stays.
- A too-small rectangle or circle is rejected.
- Delete, undo and redo with the road selected.
- Undo past the first plot gives no plot. Redo brings it back.
- Undo and redo with empty stacks do nothing, and their buttons are disabled.
- History never grows past the cap.
- Rapid undo and redo: the store's latest wins and the engine gets one run per settled state (the bridge already coalesces; don't change it).
- The keyboard shortcuts don't fire inside the road-width field.
- Teardown removes every keyboard listener.

## Checks

Test-first; jsdom with a fake map and a fake terra-draw where needed, no tiles. Finish with all five checks green. Then run the app on port 5173 and say what you could and couldn't try by hand.
