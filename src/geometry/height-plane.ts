import type { RoadStrip } from '../types/engine'
import type { Vec2 } from '../types/geometry'
import type { MeshBuffers } from '../types/results'
import type { Site } from './designs'
import type { LocalEdge } from './plot'
import { cross } from './plot'
import { distanceToEdge } from './roads'
import { roadStrips } from './road-strips'
import { triangulate, type Triangle } from './triangulate'

// Vertical interpolation error inside each road cell, excluding the existing millimetre cell-boundary approximation.
export const HEIGHT_PLANE_ERROR_M = 0.05
const MAX_DEPTH = 40

function planar(triangle: Triangle, edge: LocalEdge): boolean {
  const dx = edge.b.x - edge.a.x,
    dy = edge.b.y - edge.a.y
  const length2 = dx * dx + dy * dy
  const projections = triangle.map((p) => ((p.x - edge.a.x) * dx + (p.y - edge.a.y) * dy) / length2)
  const sides = triangle.map((p) => cross(edge.a, edge.b, p))
  return (
    projections.every((t) => t >= 0 && t <= 1) &&
    (sides.every((v) => v >= 0) || sides.every((v) => v <= 0))
  )
}

function refined(
  triangle: Triangle,
  edge: LocalEdge,
  factor: number,
  emit: (triangle: Triangle) => void,
  depth = 0,
): void {
  const [a, b, c] = triangle
  const lengths = [
    Math.hypot(a.x - b.x, a.y - b.y),
    Math.hypot(b.x - c.x, b.y - c.y),
    Math.hypot(c.x - a.x, c.y - a.y),
  ]
  const diameter = Math.max(...lengths)
  const minimum = Math.max(0, Math.min(...triangle.map((p) => distanceToEdge(p, edge))) - diameter)
  // Distance to a segment is 1-Lipschitz, with Hessian bounded by 1 / distance away from the segment.
  const errorM =
    factor * (minimum > 0 ? Math.min(diameter, (diameter * diameter) / (2 * minimum)) : diameter)
  if (planar(triangle, edge) || errorM <= HEIGHT_PLANE_ERROR_M) {
    emit(triangle)
    return
  }
  if (depth >= MAX_DEPTH)
    throw new Error('The road height surface exceeds its geometric precision budget')
  const longest = lengths.indexOf(diameter)
  const p = triangle[longest],
    q = triangle[(longest + 1) % 3],
    r = triangle[(longest + 2) % 3]
  if (!p || !q || !r) return
  const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
  refined([p, middle, r], edge, factor, emit, depth + 1)
  refined([middle, q, r], edge, factor, emit, depth + 1)
}

export function heightPlane(
  site: Site,
  roads: readonly RoadStrip[] = roadStrips(site.ring, site.edges),
): MeshBuffers {
  const positions: number[] = [],
    indices: number[] = [],
    edges: number[] = []
  const triangle = (points: Triangle, height: (point: Vec2) => number) => {
    const index = positions.length / 3
    for (const point of points) positions.push(point.x, point.y, height(point))
    indices.push(index, index + 1, index + 2)
  }
  for (const { edge, area } of site.roadCells) {
    const height = (point: Vec2) =>
      site.policy.heightFactor * (distanceToEdge(point, edge) + (edge.widthM ?? 0))
    for (const polygon of area)
      for (const face of triangulate(polygon))
        refined(face, edge, site.policy.heightFactor, (points) => triangle(points, height))
  }
  for (const road of roads) {
    const edge = site.edges.find((edge) => edge.key === road.key)
    if (!edge || !road.strip.length) continue
    const lengthM = Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)
    const height = (point: Vec2) =>
      Math.max(0, site.policy.heightFactor * (road.widthM + cross(edge.a, edge.b, point) / lengthM))
    for (const face of triangulate({ outer: road.strip, holes: [] })) triangle(face, height)
  }
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    edges: new Float32Array(edges),
  }
}
