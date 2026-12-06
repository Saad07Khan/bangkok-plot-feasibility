import type { Polygon, Ring } from '../types/geometry'
import type { Floor } from '../types/results'
import { envelopeGhost } from './envelopeGhost'

const FLOOR_M = 3
const square = (size: number, at = 0): Ring => [
  { x: at, y: at },
  { x: at + size, y: at },
  { x: at + size, y: at + size },
  { x: at, y: at + size },
]
const floor = (index: number, area: readonly Polygon[]): Floor => ({
  index,
  baseM: index * FLOOR_M,
  heightM: FLOOR_M,
  area,
  areaM2: 0,
})
const stack = (count: number, area: (i: number) => readonly Polygon[]) =>
  Array.from({ length: count }, (_, i) => floor(i, area(i)))

const segments = (buffers: { edges: Float32Array }) => buffers.edges.length / 6
const triangles = (buffers: { indices: Uint32Array }) => buffers.indices.length / 3
const lineHeights = (edges: Float32Array) => {
  const heights = new Set<number>()
  for (let i = 0; i < edges.length; i += 6)
    if (edges[i + 2] === edges[i + 5]) heights.add(edges[i + 2] ?? NaN)
  return [...heights].sort((a, b) => a - b)
}

describe('envelope ghost', () => {
  it('draws one bottom outline, one top outline and the corners for a straight stack', () => {
    const ghost = envelopeGhost(stack(10, () => [{ outer: square(10), holes: [] }]))
    expect(segments(ghost)).toBe(12)
    expect(lineHeights(ghost.edges)).toEqual([0, 30])
    expect(triangles(ghost)).toBe(8)
  })

  it('adds floor lines only where the outline changes', () => {
    const ghost = envelopeGhost(
      stack(10, (i) => [{ outer: i < 4 ? square(20) : square(10, 5), holes: [] }]),
    )
    expect(lineHeights(ghost.edges)).toEqual([0, 12, 30])
    expect(segments(ghost)).toBe(24)
  })

  it('draws holes and split floors', () => {
    const courtyard = { outer: square(30), holes: [[...square(10, 10)].reverse()] }
    const split = [
      { outer: square(5), holes: [] },
      { outer: square(5, 20), holes: [] },
    ]
    expect(segments(envelopeGhost(stack(2, () => [courtyard])))).toBe(24)
    expect(segments(envelopeGhost(stack(2, () => split)))).toBe(24)
  })

  it('places the walls between the tier bottom and top', () => {
    const ghost = envelopeGhost(stack(3, () => [{ outer: square(10), holes: [] }]))
    const zs = new Set<number>()
    for (let i = 2; i < ghost.positions.length; i += 3) zs.add(ghost.positions[i] ?? NaN)
    expect([...zs].sort((a, b) => a - b)).toEqual([0, 9])
  })

  it('is empty for an empty envelope', () => {
    const ghost = envelopeGhost([])
    expect([ghost.positions.length, ghost.indices.length, ghost.edges.length]).toEqual([0, 0, 0])
  })
})
