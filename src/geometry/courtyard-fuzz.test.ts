import { expect, it } from 'vitest'
import { inset } from './footprint'
import { polygonArea } from './polygons'
import { triangulate } from './triangulate'
import { cross } from './plot'
import { metrics } from './metrics'
import { meshBuffers } from './mesh'
import type { MultiPolygon } from '../types/geometry'

it('400 seeded courtyard offsets preserve holes, mesh area and reconciled metrics', () => {
  let seed = 0xc047
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 400; i++) {
    const w = 20 + random() * 60,
      h = 20 + random() * 60,
      d = random() * 2
    const area: MultiPolygon = [
      {
        outer: [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ],
        holes: [
          [
            { x: w / 3, y: h / 3 },
            { x: w / 3, y: (h * 2) / 3 },
            { x: (w * 2) / 3, y: (h * 2) / 3 },
            { x: (w * 2) / 3, y: h / 3 },
          ],
        ],
      },
    ]
    const offset = inset(area, d)
    expect(offset).toHaveLength(1)
    expect(offset[0]?.holes).toHaveLength(1)
    const areaM2 = polygonArea(offset)
    const polygon = offset[0]
    if (!polygon) throw new Error('Missing courtyard')
    const triangles = triangulate(polygon)
    expect(triangles.reduce((sum, [a, b, c]) => sum + cross(a, b, c) / 2, 0)).toBeCloseTo(areaM2, 2)
    const floors = [0, 1].map((index) => ({
      index,
      baseM: index * 3,
      heightM: 3,
      area: offset,
      areaM2,
    }))
    const m = metrics(w * h, floors)
    expect(m.gfaM2).toBeCloseTo(2 * areaM2, 2)
    expect(m.footprintM2).toBeCloseTo(areaM2, 2)
    expect(m.far * m.plotAreaM2).toBeCloseTo(m.gfaM2, 2)
    expect(m.osr * m.gfaM2).toBeCloseTo(m.openSpaceM2, 2)
    expect(m.coverage * m.plotAreaM2 + m.openSpaceM2).toBeCloseTo(w * h, 2)
    const mesh = meshBuffers(floors)
    expect([...mesh.positions].every(Number.isFinite)).toBe(true)
    expect([...mesh.indices].every((index) => index < mesh.positions.length / 3)).toBe(true)
  }
})
