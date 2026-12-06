import { describe, expect, it } from 'vitest'
import { meshBuffers } from './mesh'
import { triangulate } from './triangulate'
import { cross } from './plot'
import type { Polygon } from '../types/geometry'

const courtyard: Polygon = {
  outer: [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ],
  holes: [
    [
      { x: 3, y: 3 },
      { x: 3, y: 7 },
      { x: 7, y: 7 },
      { x: 7, y: 3 },
    ],
  ],
}
describe('meshes with holes', () => {
  it('triangulates a courtyard without filling its hole', () => {
    const triangles = triangulate(courtyard)
    expect(triangles.reduce((sum, [a, b, c]) => sum + cross(a, b, c) / 2, 0)).toBeCloseTo(84, 8)
    expect(
      triangles.every(([a, b, c]) => {
        const x = (a.x + b.x + c.x) / 3,
          y = (a.y + b.y + c.y) / 3
        return !(x > 3 && x < 7 && y > 3 && y < 7)
      }),
    ).toBe(true)
  })
  it('makes indexed bottom/top floors, outer/inner walls and edge segments, z up', () => {
    const mesh = meshBuffers([{ index: 0, baseM: 0, heightM: 3, area: [courtyard], areaM2: 84 }])
    expect(mesh.positions).toBeInstanceOf(Float32Array)
    expect(mesh.indices).toBeInstanceOf(Uint32Array)
    expect(mesh.edges.length % 6).toBe(0)
    expect(mesh.indices.length).toBeGreaterThan(48)
    expect(Math.max(...mesh.positions.filter((_, i) => i % 3 === 2))).toBe(3)
    expect([...mesh.indices].every((i) => i < mesh.positions.length / 3)).toBe(true)
  })
  it('handles empty output', () => expect(meshBuffers([]).positions.length).toBe(0))
})

it('keeps multiple holes and a concave outline out of the triangles', () => {
  const polygon: Polygon = {
    outer: [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 10 },
      { x: 20, y: 10 },
      { x: 20, y: 30 },
      { x: 0, y: 30 },
    ],
    holes: [
      [
        { x: 3, y: 3 },
        { x: 3, y: 7 },
        { x: 7, y: 7 },
        { x: 7, y: 3 },
      ],
      [
        { x: 12, y: 12 },
        { x: 12, y: 18 },
        { x: 18, y: 18 },
        { x: 18, y: 12 },
      ],
    ],
  }
  expect(triangulate(polygon).reduce((sum, [a, b, c]) => sum + cross(a, b, c) / 2, 0)).toBeCloseTo(
    648,
    8,
  )
})
