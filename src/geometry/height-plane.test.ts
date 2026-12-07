import { expect, it } from 'vitest'
import { fixtureEdges } from './test-plots'
import { plotFixtures } from '../fixtures/plots'
import { siteFor } from './designs'
import { heightLimitAt } from './envelope'
import { distanceToEdge } from './roads'
import { heightPlane, HEIGHT_PLANE_ERROR_M } from './height-plane'
import { polygonArea } from './polygons'
import { policyFor } from '../worker/policy'

it('starts at zero on the far boundary and rises by the policy factor', () => {
  const fixture = plotFixtures[0]!
  const edges = fixtureEdges(0)
  const site = siteFor(
    fixture.ring,
    edges,
    polygonArea([{ outer: fixture.ring, holes: [] }]),
    policyFor(),
  )
  const mesh = heightPlane(site)
  expect(mesh.indices.length).toBeGreaterThan(0)
  const heights = Array.from(mesh.positions).filter((_, i) => i % 3 === 2)
  expect(Math.min(...heights)).toBe(0)
  expect(Math.max(...heights)).toBeGreaterThan(0)
})

it('keeps endpoint curves and unequal-road seams within separate governing patches', () => {
  const ring = [
    { x: 0, y: 0 },
    { x: 40, y: 0 },
    { x: 40, y: 20 },
    { x: 20, y: 20 },
    { x: 20, y: 40 },
    { x: 0, y: 40 },
  ]
  const edges = ring.map((a, i) => ({
    a,
    b: ring[(i + 1) % ring.length] ?? a,
    key: `${i}`,
    widthM: i === 0 ? 12 : i === 2 ? 20 : null,
  }))
  const site = siteFor(ring, edges, 1200, policyFor())
  const mesh = heightPlane(site)
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const points = Array.from(mesh.indices.slice(i, i + 3)).map((index) => ({
      x: mesh.positions[index * 3]!,
      y: mesh.positions[index * 3 + 1]!,
      z: mesh.positions[index * 3 + 2]!,
    }))
    const middle = {
      x: points.reduce((n, p) => n + p.x, 0) / 3,
      y: points.reduce((n, p) => n + p.y, 0) / 3,
    }
    if (
      middle.x <= 0 ||
      middle.y <= 0 ||
      middle.x >= 40 ||
      middle.y >= 40 ||
      (middle.x > 20 && middle.y > 20)
    )
      continue
    const interpolated = points.reduce((n, p) => n + p.z, 0) / 3
    const roads = edges.filter((edge) => edge.widthM !== null)
    const patch = roads.find((edge) =>
      points.every(
        (point) =>
          Math.abs(
            point.z - site.policy.heightFactor * (distanceToEdge(point, edge) + (edge.widthM ?? 0)),
          ) < 0.002,
      ),
    )
    expect(patch).toBeDefined()
    const distances = roads.map((edge) => distanceToEdge(middle, edge)).sort((a, b) => a - b)
    if ((distances[1] ?? Infinity) - (distances[0] ?? 0) <= 0.002) continue
    expect(Math.abs(interpolated - heightLimitAt(middle, edges, site.policy))).toBeLessThan(
      HEIGHT_PLANE_ERROR_M + 0.002,
    )
  }
})
