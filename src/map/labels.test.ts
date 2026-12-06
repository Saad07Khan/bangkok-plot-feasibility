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
      expect.arrayContaining(['Road 12 m · 24.3 m', '50 m', '24.3 m', '1,215 m²']),
    )
    expect(texts).toHaveLength(5)
  })
  it('puts edge labels just outside the plot and the area label inside a concave plot', () => {
    const labels = placed(inputFor(L), 10)
    const area = labels.find((l) => l.kind === 'area')
    expect(area?.text).toBe('275 m²')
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
    expect(texts).toContain('60 m')
    expect(texts).not.toContain('1.5 m')
    expect(texts).not.toContain('Road 12 m · 60 m'.replace('60', '1.5'))
  })
  it('has no labels without a plot', () => {
    expect(plotLabels(null, fakeScreen(10)).features).toEqual([])
  })
})
