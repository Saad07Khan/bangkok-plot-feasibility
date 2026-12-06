import {
  Map as MapLibreMap,
  MercatorCoordinate,
  setWorkerUrl,
  type GeoJSONSourceSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Matrix4, Vector3 } from 'three'
import { appStore } from '../../state/store'
import type { LngLat } from '../../types/geometry'
import { attachRenderLayer } from '../attach'
import { writeOriginMatrix } from '../origin'
import { PLOT_A, plotAResult } from './plotA'

// Dev-only page at #render: plot A's hand-built result on the real map, without the engine.

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
const VIEW = { zoom: 18, pitch: 55, bearing: -30 }

// Plot A's ring drawn by MapLibre itself, so the 3D base can be checked against it.
function plotOutline(origin: LngLat): GeoJSONSourceSpecification['data'] {
  const matrix = writeOriginMatrix(new Matrix4(), origin)
  const coordinates = [...PLOT_A.ring, ...PLOT_A.ring.slice(0, 1)].map((v) => {
    const at = new Vector3(v.x, v.y, 0).applyMatrix4(matrix)
    return new MercatorCoordinate(at.x, at.y).toLngLat().toArray()
  })
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }
}

export function mountRenderHarness(container: HTMLElement): void {
  // Vite's dep pre-bundling moves maplibre away from its worker file, so point at it.
  setWorkerUrl(workerUrl)
  container.style.position = 'fixed'
  container.style.inset = '0'
  const result = plotAResult()
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    center: [result.origin[0], result.origin[1]],
    ...VIEW,
    canvasContextAttributes: { antialias: true },
  })
  map.on('load', () => {
    map.addSource('harness-plot', { type: 'geojson', data: plotOutline(result.origin) })
    map.addLayer({
      id: 'harness-plot',
      type: 'line',
      source: 'harness-plot',
      paint: { 'line-color': '#d92d20', 'line-width': 2 },
    })
  })
  attachRenderLayer(map, appStore)
  const id = appStore.getState().beginRequest()
  appStore.getState().applyResult({ ...result, id })
}
