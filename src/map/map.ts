import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { START_PITCH } from './camera'
import { attachOrbit } from './orbit'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

const BANGKOK_CENTER: [number, number] = [100.56, 13.73]
const START_ZOOM = 16
export function createMap(container: HTMLElement) {
  // Vite's dependency pre-bundling separates maplibre from its worker file.
  setWorkerUrl(workerUrl)
  const map = new MapLibreMap({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    canvasContextAttributes: { antialias: true },
    center: BANGKOK_CENTER,
    zoom: START_ZOOM,
    pitch: START_PITCH,
    dragPan: false,
    boxZoom: false,
  })
  const detachOrbit = attachOrbit(map)
  const setMercator = () => map.setProjection({ type: 'mercator' })
  map.on('style.load', setMercator)
  let removed = false
  return {
    map,
    teardown: () => {
      if (removed) return
      removed = true
      detachOrbit()
      map.off('style.load', setMercator)
      map.remove()
    },
  }
}
