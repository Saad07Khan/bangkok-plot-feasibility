import { expect, it } from 'vitest'
import type { Floor } from '../types/results'
import { policyFor } from '../worker/policy'
import { siteFor } from './designs'
import { polygonArea } from './polygons'
import { floorViolations, partitionFloors } from './violations'

const ring = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]
const edges = ring.map((a, i) => ({
  a,
  b: ring[(i + 1) % ring.length] ?? a,
  key: `${i}`,
  widthM: i === 0 ? 12 : null,
}))
const policy = policyFor()
const regime = { highRise: false, large: false, extraLarge: false, roadTiers: true }
const site = siteFor(ring, edges, 2000, policy)
const area = [
  {
    outer: [
      { x: 6, y: 6 },
      { x: 34, y: 6 },
      { x: 34, y: 44 },
      { x: 6, y: 44 },
    ],
    holes: [],
  },
]
const floor = (index: number, heightM = 3): Floor => ({
  index,
  baseM: index * heightM,
  heightM,
  area,
  areaM2: polygonArea(area),
})

it('measures the partial road-height violation at the actual floor top', () => {
  const violations = floorViolations(site, regime, [floor(0, 40)])
  expect(violations[0]?.outsideEnvelopeM2).toBeCloseTo(28 * 2, 2)
  expect(violations[0]?.exceedsFar).toBe(false)
})

it('marks a whole floor when there is no legal area at its height', () => {
  expect(floorViolations(site, regime, [floor(1, 100)])[0]?.outsideEnvelopeM2).toBeCloseTo(
    polygonArea(area),
    2,
  )
})

it('marks the crossing FAR floor and upper floors, leaving exact equality legal', () => {
  const floors = Array.from({ length: 4 }, (_, index) => floor(index))
  const budgetSite = {
    ...site,
    policy: { ...policy, far: (floors[0]!.areaM2 * 2) / site.plotAreaM2 },
  }
  const violations = floorViolations(budgetSite, regime, floors)
  expect(violations.map((v) => v.exceedsFar)).toEqual([false, false, true, true])
  const split = partitionFloors(floors, violations)
  expect(split.outside.map((f) => f.index)).toEqual([2, 3])
  expect(split.inside.map((f) => f.index)).toEqual([0, 1])
})

it('partitions overlapping FAR and spatial failures once without changing the attempted floors', () => {
  const floors = [floor(0, 40)]
  const before = structuredClone(floors)
  const violations = floorViolations({ ...site, policy: { ...policy, far: 0 } }, regime, floors)
  const split = partitionFloors(floors, violations)
  expect(split.inside).toEqual([])
  expect(split.outside[0]?.areaM2).toBeCloseTo(floors[0]!.areaM2, 2)
  expect(floors).toEqual(before)
})

it('preserves courtyard holes and disjoint plates when partitioning a height violation', () => {
  const holed = [
    {
      ...area[0]!,
      holes: [
        [
          { x: 10, y: 7 },
          { x: 10, y: 9 },
          { x: 12, y: 9 },
          { x: 12, y: 7 },
        ],
      ],
    },
  ]
  const attempted = { ...floor(0, 40), area: holed, areaM2: polygonArea(holed) }
  const split = partitionFloors([attempted], floorViolations(site, regime, [attempted]))
  expect(split.outside[0]?.areaM2).toBeCloseTo(54, 2)
  expect(
    split.inside.reduce((sum, f) => sum + f.areaM2, 0) +
      split.outside.reduce((sum, f) => sum + f.areaM2, 0),
  ).toBeCloseTo(attempted.areaM2, 2)
  const separated = {
    ...attempted,
    area: [
      ...holed,
      {
        outer: [
          { x: 35, y: 10 },
          { x: 36, y: 10 },
          { x: 36, y: 11 },
          { x: 35, y: 11 },
        ],
        holes: [],
      },
    ],
  }
  const separatedFloor = { ...separated, areaM2: polygonArea(separated.area) }
  const pieces = partitionFloors([separatedFloor], floorViolations(site, regime, [separatedFloor]))
  expect(pieces.inside[0]?.area).toHaveLength(2)
})
