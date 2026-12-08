import { describe, expect, it } from 'vitest'
import type { LngLat } from '../types/geometry'
import { plotZone, type ZoneArea } from './zone-membership'

const square = (lng: number, lat: number, size: number): LngLat[] => [
  [lng, lat],
  [lng + size, lat],
  [lng + size, lat + size],
  [lng, lat + size],
  [lng, lat],
]

const areas: ZoneArea[] = [
  { subzone: 'ย.10-1', polygons: [[square(100.5, 13.7, 0.01), square(100.504, 13.704, 0.002)]] },
  { subzone: 'ย.10-2', polygons: [[square(100.6, 13.7, 0.01)]] },
]

describe('plotZone', () => {
  it('names the subzone that holds the whole plot', () => {
    expect(plotZone(square(100.501, 13.701, 0.001), areas)).toEqual({
      kind: 'inside',
      subzone: 'ย.10-1',
    })
  })

  it('reports a plot that crosses the zone boundary as partly inside', () => {
    expect(plotZone(square(100.509, 13.701, 0.002), areas)).toEqual({
      kind: 'partly',
      subzones: ['ย.10-1'],
    })
  })

  it('reports a plot away from every area as outside', () => {
    expect(plotZone(square(100.55, 13.75, 0.001), areas)).toEqual({ kind: 'outside' })
  })

  it('treats a plot inside a hole as outside', () => {
    expect(plotZone(square(100.5045, 13.7045, 0.0005), areas)).toEqual({ kind: 'outside' })
  })

  it('reports a plot that surrounds a whole area as partly inside', () => {
    expect(plotZone(square(100.59, 13.69, 0.03), areas)).toEqual({
      kind: 'partly',
      subzones: ['ย.10-2'],
    })
  })

  it('reports an empty ring as outside', () => {
    expect(plotZone([], areas)).toEqual({ kind: 'outside' })
  })
})
