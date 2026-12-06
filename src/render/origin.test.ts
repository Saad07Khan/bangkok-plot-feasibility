import { MercatorCoordinate } from 'maplibre-gl'
import { Matrix4, Vector3 } from 'three'
import type { LngLat } from '../types/geometry'
import { writeOriginMatrix } from './origin'

const origin: LngLat = [100.56, 13.73]
const mercator = (at: LngLat, altitudeM = 0) =>
  MercatorCoordinate.fromLngLat({ lng: at[0], lat: at[1] }, altitudeM)
const EARTH_RADIUS_M = 6371008.8

function lngLatAt(eastM: number, northM: number): LngLat {
  const degPerM = 180 / (Math.PI * EARTH_RADIUS_M)
  const lat = origin[1] + northM * degPerM
  const lng = origin[0] + (eastM * degPerM) / Math.cos((origin[1] * Math.PI) / 180)
  return [lng, lat]
}

describe('writeOriginMatrix', () => {
  const matrix = writeOriginMatrix(new Matrix4(), origin)

  it('puts local 0,0,0 on the origin', () => {
    const p = new Vector3(0, 0, 0).applyMatrix4(matrix)
    const expected = mercator(origin)
    expect(p.x).toBeCloseTo(expected.x, 12)
    expect(p.y).toBeCloseTo(expected.y, 12)
    expect(p.z).toBeCloseTo(expected.z, 12)
  })

  it('lands a metre offset east and north on the matching Mercator coordinate', () => {
    for (const [east, north] of [
      [40, 0],
      [0, 50],
      [40, 50],
      [-300, 200],
    ] as const) {
      const p = new Vector3(east, north, 0).applyMatrix4(matrix)
      const expected = mercator(lngLatAt(east, north))
      // A few centimetres of tangent-plane drift over 300 m is expected.
      const scale = mercator(origin).meterInMercatorCoordinateUnits()
      expect(Math.abs(p.x - expected.x) / scale).toBeLessThan(0.05)
      expect(Math.abs(p.y - expected.y) / scale).toBeLessThan(0.05)
    }
  })

  it('points local north at decreasing Mercator y', () => {
    const north = new Vector3(0, 10, 0).applyMatrix4(matrix)
    expect(north.y).toBeLessThan(matrix.elements[13])
  })

  it('maps height in metres to Mercator altitude', () => {
    const p = new Vector3(0, 0, 36).applyMatrix4(matrix)
    expect(p.z).toBeCloseTo(mercator(origin, 36).z, 14)
  })

  it('rewrites the same matrix in place', () => {
    const target = new Matrix4()
    expect(writeOriginMatrix(target, [100.5, 13.7])).toBe(target)
  })
})
