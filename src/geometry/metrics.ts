import type { Floor, Metrics } from '../types/results'
import { polygonArea, unionAreas } from './polygons'

export function metrics(plotAreaM2: number, floors: readonly Floor[]): Metrics {
  if (!Number.isFinite(plotAreaM2) || plotAreaM2 <= 0)
    throw new Error('Plot area must be positive and finite')
  const gfaM2 = floors.reduce((sum, floor) => sum + polygonArea(floor.area), 0)
  const footprintM2 = polygonArea(unionAreas(floors.map((floor) => floor.area)))
  const openSpaceM2 = plotAreaM2 - footprintM2
  return {
    plotAreaM2,
    footprintM2,
    gfaM2,
    far: gfaM2 / plotAreaM2,
    openSpaceM2,
    osr: gfaM2 > 0 ? openSpaceM2 / gfaM2 : 0,
    coverage: footprintM2 / plotAreaM2,
    heightM: Math.max(0, ...floors.map((floor) => floor.baseM + floor.heightM)),
    floorCount: floors.length,
  }
}
