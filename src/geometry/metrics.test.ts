import { describe, expect, it } from 'vitest'
import { metrics } from './metrics'
import type { Floor } from '../types/results'
const rectangle = (x: number, y: number, w: number, h: number) => ({
  outer: [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ],
  holes: [],
})
describe('metrics', () => {
  it('uses the union of projected floors for covered land and uncovered land/GFA for OSR', () => {
    const floors: Floor[] = [
      { index: 0, baseM: 0, heightM: 3, area: [rectangle(0, 0, 10, 10)], areaM2: 100 },
      { index: 1, baseM: 3, heightM: 3, area: [rectangle(5, 0, 10, 10)], areaM2: 100 },
    ]
    expect(metrics(1000, floors)).toEqual({
      plotAreaM2: 1000,
      footprintM2: 150,
      gfaM2: 200,
      far: 0.2,
      openSpaceM2: 850,
      osr: 4.25,
      coverage: 0.15,
      heightM: 6,
      floorCount: 2,
    })
  })
  it('keeps empty designs finite', () =>
    expect(Object.values(metrics(100, [])).every(Number.isFinite)).toBe(true))
})
