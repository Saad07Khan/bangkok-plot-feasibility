import { describe, expect, it } from 'vitest'
import { policyFor } from '../worker/policy'
import { footprintCapM2, insetToArea, openSpaceGfaCapM2 } from './footprint'
import { polygonArea } from './polygons'

const square = (size: number) => [
  {
    outer: [
      { x: 0, y: 0 },
      { x: size, y: 0 },
      { x: size, y: size },
      { x: 0, y: size },
    ],
    holes: [],
  },
]

describe('footprint allowed by the open-space rules', () => {
  const p = policyFor()
  it('takes the stricter of the land basis and the largest-floor basis', () => {
    const landM2 = 2000
    const expected = Math.min(landM2 * (1 - p.landOpenRatio), landM2 / (1 + p.floorOpenRatio))
    expect(footprintCapM2(landM2, false, p)).toBeCloseTo(expected, 9)
    const special = Math.min(
      landM2 * (1 - Math.max(p.landOpenRatio, p.specialLandOpenRatio)),
      landM2 / (1 + p.floorOpenRatio),
    )
    expect(footprintCapM2(landM2, true, p)).toBeCloseTo(special, 9)
  })
  it('caps floor area so the uncovered land meets the GFA basis', () => {
    expect(openSpaceGfaCapM2(2000, 1400, p) * p.gfaOpenRatio).toBeCloseTo(600, 9)
  })
  it('insets a plate to the largest area within the cap, keeping it centred', () => {
    const plate = insetToArea(square(40), 900)
    expect(polygonArea(plate)).toBeLessThanOrEqual(900)
    expect(polygonArea(plate)).toBeGreaterThan(899.9)
    const xs = plate[0]?.outer.map((v) => v.x) ?? []
    expect(Math.min(...xs)).toBeCloseTo(5, 2)
    expect(insetToArea(square(10), 900)).toEqual(square(10))
  })
})
