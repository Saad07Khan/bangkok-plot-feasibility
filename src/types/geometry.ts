export type Vec2 = { readonly x: number; readonly y: number }

// Local metres around the plot origin: x east, y north. Outer rings CCW, holes CW, no closing point.
export type Ring = readonly Vec2[]

export type Polygon = { readonly outer: Ring; readonly holes: readonly Ring[] }

export type MultiPolygon = readonly Polygon[]

export type LngLat = readonly [lng: number, lat: number]
