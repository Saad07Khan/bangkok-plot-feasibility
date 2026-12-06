import { project } from '../../geometry/projection'
import type { LngLat, Vec2 } from '../../types/geometry'

export const TEST_ORIGIN: LngLat = [100.56, 13.73]

// Screen pixels at a fixed scale around the test origin; screen y points down.
export function fakeScreen(pxPerM: number) {
  return {
    project(point: LngLat | [number, number]): Vec2 {
      const local = project(point, TEST_ORIGIN)
      return { x: local.x * pxPerM, y: -local.y * pxPerM }
    },
  }
}
