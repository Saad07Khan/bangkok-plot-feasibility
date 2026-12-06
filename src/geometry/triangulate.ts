import { ShapeUtils, Vector2 } from 'three'
import type { Polygon, Vec2 } from '../types/geometry'
import { cross } from './plot'

export type Triangle = readonly [Vec2, Vec2, Vec2]

// Earcut via three.js, which handles concave outlines and holes; ShapeUtils reorders its inputs, so it gets copies.
export function triangulate(polygon: Polygon): Triangle[] {
  const contour = polygon.outer.map((p) => new Vector2(p.x, p.y))
  const holes = polygon.holes.map((hole) => hole.map((p) => new Vector2(p.x, p.y)))
  const faces = ShapeUtils.triangulateShape(contour, holes)
  const points: Vec2[] = [...contour, ...holes.flat()].map((p) => ({ x: p.x, y: p.y }))
  return faces.flatMap(([i, j, k]) => {
    const a = points[i ?? -1],
      b = points[j ?? -1],
      c = points[k ?? -1]
    if (!a || !b || !c) return []
    const turn = cross(a, b, c)
    if (turn === 0) return []
    return [turn > 0 ? ([a, b, c] as const) : ([a, c, b] as const)]
  })
}
