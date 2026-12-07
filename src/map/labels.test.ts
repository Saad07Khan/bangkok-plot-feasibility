import { edgeKey } from '../geometry/plot'
import { pointInPolygonD, PointInPolygonResult } from 'clipper2-ts'
import { project } from '../geometry/projection'
import { inputFor } from '../geometry/test-plots'
import type { Vec2 } from '../types/geometry'
import { plotLabels } from './labels'
import { fakeScreen, TEST_ORIGIN } from './testing/projector'

const rect = [
  { x: 0, y: 0 },
  { x: 24.3, y: 0 },
  { x: 24.3, y: 50 },
  { x: 0, y: 50 },
]
const L = [
  { x: 0, y: 0 },
  { x: 30, y: 0 },
  { x: 30, y: 5 },
  { x: 5, y: 5 },
  { x: 5, y: 30 },
  { x: 0, y: 30 },
]

function placed(plot: ReturnType<typeof inputFor>, pxPerM: number) {
  return plotLabels(plot, fakeScreen(pxPerM)).features.map((f) => ({
    text: f.properties.text,
    kind: f.properties.kind,
    at: project([f.geometry.coordinates[0] ?? 0, f.geometry.coordinates[1] ?? 0], TEST_ORIGIN),
  }))
}
const inside = (ring: readonly Vec2[], p: Vec2) =>
  pointInPolygonD(p, [...ring]) !== PointInPolygonResult.IsOutside

describe('plot labels', () => {
  it('labels every edge in metres and the road edge with its width', () => {
    const texts = placed(inputFor(rect, 12), 10).map((l) => l.text)
    expect(texts).toEqual(
      expect.arrayContaining([
        'Road A | 12.00 m wide | 24.30 m frontage',
        '50.00 m',
        '24.30 m',
        '1,215.00 m²',
      ]),
    )
    expect(texts).toHaveLength(5)
  })
  it('puts edge labels just outside the plot and the area label inside a concave plot', () => {
    const labels = placed(inputFor(L), 10)
    const area = labels.find((l) => l.kind === 'area')
    expect(area?.text).toBe('275.00 m²')
    expect(area && inside(L, area.at)).toBe(true)
    for (const label of labels.filter((l) => l.kind !== 'area'))
      expect(inside(L, label.at)).toBe(false)
  })
  it('keeps edge labels outside a clockwise ring too', () => {
    const plot = inputFor([...L].reverse())
    for (const label of placed(plot, 10).filter((l) => l.kind !== 'area'))
      expect(inside(L, label.at)).toBe(false)
  })
  it('hides a label whose edge is shorter on screen than the label', () => {
    const thin = [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 1.5 },
      { x: 0, y: 1.5 },
    ]
    const texts = placed(inputFor(thin), 2).map((l) => l.text)
    expect(texts).toContain('60.00 m')
    expect(texts).not.toContain('1.50 m')
    expect(texts).not.toContain('Road 12.00 m · 60.00 m'.replace('60', '1.5'))
  })
  it('has no labels without a plot', () => {
    expect(plotLabels(null, fakeScreen(10)).features).toEqual([])
  })
})

it('letters roads in road-list order rather than ring order', () => {
  const plot = inputFor(rect, 12)
  const first = plot.roads[0]
  if (!first) throw new Error('Missing road')
  const second = { key: `${plot.ring[1]?.join(',')}`, widthM: 8 }
  const edges = plot.ring
  const a = edges[1],
    b = edges[2]
  if (!a || !b) throw new Error('Missing edge')
  second.key = edgeKey(a, b)
  const texts = placed({ ...plot, roads: [second, first] }, 20).map((l) => l.text)
  expect(texts).toContain('Road A | 8.00 m wide | 50.00 m frontage')
  expect(texts).toContain('Road B | 12.00 m wide | 24.30 m frontage')
})
