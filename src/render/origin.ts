import { MercatorCoordinate } from 'maplibre-gl'
import type { Matrix4 } from 'three'
import type { LngLat } from '../types/geometry'

// Local metres (x east, y north, z up) to Mercator: translate to the origin, scale by s, flip y because Mercator y points south.
export function writeOriginMatrix(target: Matrix4, origin: LngLat): Matrix4 {
  const at = MercatorCoordinate.fromLngLat({ lng: origin[0], lat: origin[1] }, 0)
  const s = at.meterInMercatorCoordinateUnits()
  return target.set(s, 0, 0, at.x, 0, -s, 0, at.y, 0, 0, s, at.z, 0, 0, 0, 1)
}
