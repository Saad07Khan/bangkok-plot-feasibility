import { describe, expect, it } from 'vitest'
import { FillRule, intersectD } from 'clipper2-ts'
import type { Ring } from '../types/geometry'
import { polygonArea, polygons, PRECISION } from './polygons'
import type { LocalEdge } from './plot'
import { roadStrips } from './road-strips'
import { fixtureEdges } from './test-plots'
import { plotFixtures } from '../fixtures/plots'

function edges(ring: Ring, widths: readonly (number | null)[]): LocalEdge[] {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (!b) throw new Error('Missing endpoint')
    return { a, b, key: `${i}`, widthM: widths[i] ?? null }
  })
}
const area = (ring: Ring) => polygonArea([{ outer: ring, holes: [] }])
const overlapM2 = (a: Ring, b: Ring) =>
  polygonArea(polygons(intersectD([[...a]], [[...b]], FillRule.NonZero, PRECISION)))

describe('assumed right of way per road edge', () => {
  const plotA = plotFixtures[0]
  if (!plotA) throw new Error('Missing fixture')
  it('offsets plot A outward by the road width with the centreline at half width', () => {
    const [strip] = roadStrips(plotA.ring, fixtureEdges(0))
    if (!strip) throw new Error('Missing strip')
    expect(strip.key).toBe('0')
    expect(strip.widthM).toBe(12)
    expect(area(strip.strip)).toBeCloseTo(40 * 12, 2)
    expect(Math.min(...strip.strip.map((v) => v.y))).toBeCloseTo(-12, 6)
    expect(Math.max(...strip.strip.map((v) => v.y))).toBeCloseTo(0, 6)
    expect(strip.centreline).toHaveLength(1)
    expect(strip.centreline[0]?.map((v) => v.y)).toEqual([-6, -6])
    expect(overlapM2(strip.strip, plotA.ring)).toBeCloseTo(0, 6)
  })
  it('moves the far boundary and centreline with the width, never the plot', () => {
    const wider = fixtureEdges(0).map((e) => (e.widthM === null ? e : { ...e, widthM: 18 }))
    const [strip] = roadStrips(plotA.ring, wider)
    expect(Math.min(...(strip?.strip ?? []).map((v) => v.y))).toBeCloseTo(-18, 6)
    expect(strip?.centreline[0]?.map((v) => v.y)).toEqual([-9, -9])
    expect(Math.max(...(strip?.strip ?? []).map((v) => v.y))).toBeCloseTo(0, 6)
  })
  it('keeps both strips on a corner plot', () => {
    const strips = roadStrips(plotFixtures[2]?.ring ?? [], fixtureEdges(2))
    expect(strips.map((s) => [s.key, s.widthM])).toEqual([
      ['0', 12],
      ['3', 20],
    ])
    expect(area(strips[1]?.strip ?? [])).toBeCloseTo(30 * 20, 2)
  })
  it('clips a strip that would cover the plot of a concave site', () => {
    const ring: Ring = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 30 },
      { x: 20, y: 10 },
      { x: 10, y: 40 },
      { x: 0, y: 40 },
    ]
    const [strip] = roadStrips(ring, edges(ring, [null, null, 30]))
    if (!strip) throw new Error('Missing strip')
    const rawM2 = Math.hypot(20, 20) * 30
    expect(area(strip.strip)).toBeLessThan(rawM2 - 1)
    expect(overlapM2(strip.strip, ring)).toBeCloseTo(0, 3)
  })
  it('keeps only the centreline outside a concave plot', () => {
    const shortLeg: Ring = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 20 },
      { x: 20, y: 20 },
      { x: 20, y: 5 },
      { x: 10, y: 5 },
      { x: 10, y: 12 },
      { x: 0, y: 12 },
    ]
    const [crossing] = roadStrips(shortLeg, edges(shortLeg, [null, null, null, 24]))
    expect(crossing?.centreline).toHaveLength(1)
    const piece = crossing?.centreline[0]
    expect(piece?.map((v) => v.x)).toEqual([8, 8])
    expect(piece?.map((v) => v.y).sort((a, b) => a - b)).toEqual([12, 20])
    const tallLeg: Ring = shortLeg.map((v) => (v.y === 12 ? { ...v, y: 20 } : v))
    const [inside] = roadStrips(tallLeg, edges(tallLeg, [null, null, null, 24]))
    expect(inside?.centreline).toEqual([])
  })
  it('makes no strip for edges that are not roads', () => {
    expect(roadStrips(plotA.ring, edges(plotA.ring, []))).toEqual([])
  })
})
