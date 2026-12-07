import { areaD, areaPathsD, intersectD, FillRule } from 'clipper2-ts'
import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import { project } from '../geometry/projection'
import { PRECISION } from '../geometry/polygons'
import type { AppState, AppStore } from '../state/store'
import type { LngLat } from '../types/geometry'
import type { PlotInput } from '../types/plot'
import { BUILDINGS_LAYER_ID, type OverlayMap } from './overlay'
import { localRing } from './plotShape'

// Wait for a drag to settle before reading tiles, so querying never runs per frame.
export const HIDE_DELAY_MS = 150
const BUILDING_SOURCE_ID = 'openmaptiles'
const BUILDING_SOURCE_LAYER = 'building'

type BuildingFeature = { readonly id?: string | number; readonly geometry: unknown }
type BuildingEvent = 'sourcedata' | 'style.load'
export type BuildingMap = Pick<OverlayMap, 'getLayer' | 'setLayoutProperty' | 'setFilter'> & {
  getFilter(layerId: string): unknown
  querySourceFeatures(sourceId: string, params: { sourceLayer: string }): readonly BuildingFeature[]
  on(type: BuildingEvent, listener: (event?: unknown) => void): unknown
  off(type: BuildingEvent, listener: (event?: unknown) => void): unknown
}

// The style's own building filter, kept so the plot exclusion is added to it, not swapped for it.
function isExpression(value: unknown): value is ExpressionSpecification {
  return Array.isArray(value) && typeof value[0] === 'string'
}

function isPosition(value: unknown): value is [number, number] {
  return Array.isArray(value) && typeof value[0] === 'number' && typeof value[1] === 'number'
}

function buildingPaths(geometry: unknown, origin: LngLat) {
  if (typeof geometry !== 'object' || geometry === null || !('coordinates' in geometry)) return []
  const type = 'type' in geometry ? geometry.type : null
  const coordinates: unknown = geometry.coordinates
  if (!Array.isArray(coordinates)) return []
  const polygons: unknown[] =
    type === 'MultiPolygon' ? coordinates : type === 'Polygon' ? [coordinates] : []
  return polygons.flatMap((polygon) => {
    if (!Array.isArray(polygon)) return []
    return polygon.flatMap((ring: unknown, index: number) => {
      if (!Array.isArray(ring) || !ring.every(isPosition)) return []
      const local = ring.map((point) => project(point, origin))
      if (local.length < 3) return []
      if (areaD(local) > 0 !== (index === 0)) local.reverse()
      return [local]
    })
  })
}

export function buildingsInside(
  features: readonly BuildingFeature[],
  plot: PlotInput,
): (string | number)[] {
  const origin = plot.ring[0]
  if (!origin) return []
  const plotRing = localRing(plot.ring, origin)
  const ids = new Set<string | number>()
  for (const feature of features) {
    if (feature.id === undefined) continue
    const paths = buildingPaths(feature.geometry, origin)
    if (
      paths.length &&
      Math.abs(areaPathsD(intersectD(paths, [plotRing], FillRule.NonZero, PRECISION))) > 0
    )
      ids.add(feature.id)
  }
  return [...ids].sort((a, b) =>
    typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)),
  )
}

function loadedBuildingTiles(event: unknown): boolean {
  return (
    typeof event === 'object' &&
    event !== null &&
    'sourceId' in event &&
    event.sourceId === BUILDING_SOURCE_ID &&
    'isSourceLoaded' in event &&
    event.isSourceLoaded === true
  )
}

// Hides OSM buildings standing on the plot by id (tiles carry OSM ids), and applies the buildings switch.
export function attachContextBuildings(map: BuildingMap, store: AppStore): () => void {
  let base: ExpressionSpecification | null = null
  let hidden = ''
  let timer: ReturnType<typeof setTimeout> | undefined

  const applyFilter = () => {
    timer = undefined
    if (!map.getLayer(BUILDINGS_LAYER_ID)) return
    const { plot } = store.getState()
    const features = plot
      ? map.querySourceFeatures(BUILDING_SOURCE_ID, { sourceLayer: BUILDING_SOURCE_LAYER })
      : []
    const ids = plot ? buildingsInside(features, plot) : []
    const key = JSON.stringify(ids)
    if (key === hidden) return
    hidden = key
    const exclude: ExpressionSpecification = ['!', ['in', ['id'], ['literal', ids]]]
    const next: FilterSpecification | null = ids.length
      ? base
        ? ['all', base, exclude]
        : exclude
      : base
    map.setFilter(BUILDINGS_LAYER_ID, next)
  }
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(applyFilter, HIDE_DELAY_MS)
  }
  const applyVisibility = ({ layers }: AppState) => {
    if (map.getLayer(BUILDINGS_LAYER_ID))
      map.setLayoutProperty(BUILDINGS_LAYER_ID, 'visibility', layers.context ? 'visible' : 'none')
  }
  const styleLoaded = () => {
    const filter = map.getFilter(BUILDINGS_LAYER_ID)
    base = isExpression(filter) ? filter : null
    hidden = ''
    applyVisibility(store.getState())
    schedule()
  }
  const tilesLoaded = (event?: unknown) => {
    if (loadedBuildingTiles(event)) schedule()
  }

  styleLoaded()
  const unsubscribe = store.subscribe((state, prev) => {
    if (state.plot?.ring !== prev.plot?.ring) schedule()
    if (state.layers.context !== prev.layers.context) applyVisibility(state)
  })
  map.on('style.load', styleLoaded)
  map.on('sourcedata', tilesLoaded)

  return () => {
    unsubscribe()
    clearTimeout(timer)
    map.off('style.load', styleLoaded)
    map.off('sourcedata', tilesLoaded)
    if (hidden && map.getLayer(BUILDINGS_LAYER_ID)) map.setFilter(BUILDINGS_LAYER_ID, base)
  }
}
