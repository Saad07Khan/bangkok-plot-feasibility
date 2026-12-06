// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { LngLat } from '../types/geometry'
import { edgeKey } from '../geometry/plot'
import { nearestEdge, rematchRoads } from './edges'

const a: LngLat = [100, 13]
const b: LngLat = [100.001, 13]
const c: LngLat = [100.001, 13.001]
const d: LngLat = [100, 13.001]
const midpoint: LngLat = [100.0005, 13]
const ring = [a, b, c, d]
const map = {
  project: ([lng, lat]: LngLat) => ({ x: (lng - 100) * 100000, y: (lat - 13) * 100000 }),
}

describe('edge keys and picking', () => {
  it('rounds endpoints to seven decimals and ignores direction', () => {
    expect(edgeKey(a, b)).toBe(edgeKey(b, a))
    expect(edgeKey([100.00000001, 13], b)).toBe(edgeKey(a, b))
    expect(edgeKey(a, b)).toBe('100.0000000,13.0000000|100.0010000,13.0000000')
  })
  it('picks the nearest projected segment within 12 px, including its endpoints', () => {
    expect(nearestEdge(map, ring, { x: 40, y: -12 })).toBe(edgeKey(a, b))
    expect(nearestEdge(map, ring, { x: 40, y: -12.01 })).toBeNull()
    expect(nearestEdge(map, ring, { x: 110, y: 40 })).toBe(edgeKey(b, c))
    expect(nearestEdge(map, [], { x: 0, y: 0 })).toBeNull()
    expect(nearestEdge(map, [a, a, b, c], { x: 40, y: -2 })).toBe(edgeKey(a, b))
  })
  it('leaves a click on a corner to the corner handle', () => {
    expect(nearestEdge(map, ring, { x: 100, y: 0 })).toBeNull()
    expect(nearestEdge(map, ring, { x: 97, y: 2 })).toBeNull()
    expect(nearestEdge(map, ring, { x: 85, y: 2 })).toBe(edgeKey(a, b))
  })
  it('keeps the middle of a very short edge clickable', () => {
    const near: LngLat = [100.00006, 13]
    const short = [a, near, c, d]
    expect(nearestEdge(map, short, { x: 3, y: 1 })).toBe(edgeKey(a, near))
  })
})

describe('road rematching', () => {
  const road = { key: edgeKey(a, b), widthM: 12 }
  it('keeps endpoint keys through ring rotation and reversal', () => {
    expect(rematchRoads(ring, [c, b, a, d], [road])).toEqual([road])
  })
  it('passes the flag and width to both halves of an inserted midpoint', () => {
    expect(rematchRoads(ring, [a, midpoint, b, c, d], [road])).toEqual([
      { key: edgeKey(a, midpoint), widthM: 12 },
      { key: edgeKey(midpoint, b), widthM: 12 },
    ])
  })
  it('merges matching split roads when their midpoint is deleted', () => {
    const roads = [a, b].map((point) => ({ key: edgeKey(point, midpoint), widthM: 8 }))
    expect(rematchRoads([a, midpoint, b, c, d], ring, roads)).toEqual([
      { key: road.key, widthM: 8 },
    ])
  })
  it('keeps unaffected roads and drops a deleted road instead of transferring it', () => {
    const unaffected = { key: edgeKey(c, d), widthM: 8 }
    expect(rematchRoads(ring, [a, c, d], [road, unaffected])).toEqual([unaffected])
  })
  it('does not merge roads with different widths or a neighbour edge', () => {
    expect(
      rematchRoads([a, midpoint, b, c, d], ring, [
        { key: edgeKey(a, midpoint), widthM: 8 },
        { key: edgeKey(midpoint, b), widthM: 12 },
      ]),
    ).toEqual([])
  })
})

it('keeps a road attached while one endpoint is dragged', () => {
  const moved: LngLat = [100.0011, 13.0001]
  expect(rematchRoads(ring, [a, moved, c, d], [{ key: edgeKey(a, b), widthM: 12 }])).toEqual([
    { key: edgeKey(a, moved), widthM: 12 },
  ])
})
