import type { DrawMode } from './drawingModes'

export const modeHints: Readonly<Record<DrawMode, string>> = {
  rectangle: 'Click one corner, then the opposite corner.',
  circle: 'Click the centre, then click to set the radius.',
  freehand: 'Click, then move to draw. Click again to close the plot.',
  polygon: 'Click to place each corner. Click the first corner to close the plot.',
  select: 'Click an edge to mark the road. Drag a corner to reshape the plot.',
}
