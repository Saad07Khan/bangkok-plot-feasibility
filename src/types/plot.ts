import type { LngLat } from './geometry'

// Built from the edge's two lon/lat endpoints, independent of their order.
export type EdgeKey = string

export type RoadEdge = { readonly key: EdgeKey; readonly widthM: number }

export type PlotInput = { readonly ring: readonly LngLat[]; readonly roads: readonly RoadEdge[] }

export type BuildingType = 'condo' | 'house'

export type PlotIssue =
  'too-few-points' | 'self-intersecting' | 'too-small' | 'no-road-edge' | 'bad-road-width'
