import { describe, expect, it } from 'vitest'
import { areaD } from 'clipper2-ts'
import { edgeKey, preparePlot, straightEdgeKeys } from './plot'
import { inputFor } from './test-plots'
import { unproject } from './projection'
import type { LngLat, Ring } from '../types/geometry'

const origin: LngLat = [100.56, 13.73]
const rectangle: Ring = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]
describe('plot boundary', () => {
  it('uses endpoint keys independent of order', () => {
    expect(edgeKey(origin, [100.57, 13.74])).toBe(edgeKey([100.57, 13.74], origin))
    expect(edgeKey([100.5600000001, 13.73], [100.57, 13.74])).toBe(
      '100.5600000,13.7300000|100.5700000,13.7400000',
    )
  })
  it('drops closing, duplicate and collinear points and forces CCW', () => {
    const input = inputFor()
    const first = input.ring[0],
      second = input.ring[1]
    if (!first || !second) throw new Error('Missing edge')
    const midpoint: LngLat = [(first[0] + second[0]) / 2, first[1]]
    const plot = preparePlot({
      ...input,
      ring: [first, first, midpoint, ...input.ring.slice(1), first].reverse(),
    })
    expect(plot.ring).toHaveLength(4)
    expect(areaD([...plot.ring])).toBeCloseTo(2000, 2)
    expect(plot.issues).toEqual([])
  })
  it('keeps a road marked on half of an edge split by a collinear point', () => {
    const input = inputFor()
    const first = input.ring[0],
      second = input.ring[1]
    if (!first || !second) throw new Error('Missing edge')
    const midpoint: LngLat = [(first[0] + second[0]) / 2, first[1]]
    const ring = [first, midpoint, ...input.ring.slice(1)]
    const half = edgeKey(first, midpoint),
      otherHalf = edgeKey(midpoint, second)
    const oneHalf = preparePlot({ ring, roads: [{ key: half, widthM: 12 }] })
    expect(oneHalf.issues).toEqual([])
    expect(oneHalf.edges.find((e) => e.widthM !== null)).toMatchObject({ key: half, widthM: 12 })
    const bothHalves = preparePlot({
      ring,
      roads: [
        { key: half, widthM: 12 },
        { key: otherHalf, widthM: 8 },
      ],
    })
    expect(bothHalves.edges.filter((e) => e.widthM !== null)).toEqual([
      expect.objectContaining({ key: otherHalf, widthM: 8 }),
    ])
  })
  it('treats a corner within a few millimetres of a straight edge as on it', () => {
    const input = inputFor()
    const first = input.ring[0],
      second = input.ring[1]
    if (!first || !second) throw new Error('Missing edge')
    const nearly = unproject({ x: 20, y: 0.005 }, first)
    const ring = [first, nearly, ...input.ring.slice(1)]
    const half = edgeKey(first, nearly),
      otherHalf = edgeKey(nearly, second)
    const plot = preparePlot({ ring, roads: [{ key: otherHalf, widthM: 12 }] })
    expect(plot.ring).toHaveLength(4)
    expect(plot.issues).toEqual([])
    expect(straightEdgeKeys(ring, half)).toEqual([half, otherHalf])
    expect(straightEdgeKeys(ring, otherHalf)).toEqual([half, otherHalf])
    const bent = [first, unproject({ x: 20, y: 0.5 }, first), ...input.ring.slice(1)]
    expect(preparePlot({ ring: bent, roads: [] }).ring).toHaveLength(5)
    expect(straightEdgeKeys(bent, edgeKey(first, bent[1] ?? first))).toHaveLength(1)
  })
  it('rejects crossed rings, missing roads and invalid widths', () => {
    expect(
      preparePlot(
        inputFor([
          { x: 0, y: 0 },
          { x: 40, y: 50 },
          { x: 0, y: 50 },
          { x: 40, y: 0 },
        ]),
      ).issues,
    ).toContain('self-intersecting')
    for (const width of [0, -1, NaN])
      expect(preparePlot(inputFor(rectangle, width)).issues).toContain('bad-road-width')
    expect(preparePlot({ ...inputFor(), roads: [] }).issues).toContain('no-road-edge')
    expect(preparePlot({ ring: [], roads: [] }).issues).toContain('too-few-points')
  })
})

it('rejects degenerate rings and treats deleted road endpoints as no road', () => {
  const input = inputFor()
  expect(preparePlot({ ...input, roads: [{ key: 'deleted-edge', widthM: 12 }] }).issues).toContain(
    'no-road-edge',
  )
  expect(
    preparePlot(
      inputFor([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
      ]),
    ).issues,
  ).toContain('too-small')
  const rectangleOf = (widthM: number, depthM: number) =>
    inputFor([
      { x: 0, y: 0 },
      { x: widthM, y: 0 },
      { x: widthM, y: depthM },
      { x: 0, y: depthM },
    ])
  expect(preparePlot(rectangleOf(5, 9.998)).issues).toContain('too-small')
  expect(preparePlot(rectangleOf(5, 10)).issues).not.toContain('too-small')
})

it('reversal never moves a road to the opposite edge', () => {
  const input = inputFor()
  const prepared = preparePlot({ ...input, ring: [...input.ring].reverse() })
  const road = prepared.edges.filter((e) => e.widthM !== null)
  expect(road).toHaveLength(1)
  const a = input.ring[0],
    b = input.ring[1]
  if (!a || !b) throw new Error('Missing road')
  const keyed = prepared.edges.find((e) => e.key === edgeKey(a, b))
  expect(keyed?.a.y).toBeCloseTo(keyed?.b.y ?? Infinity, 6)
})
