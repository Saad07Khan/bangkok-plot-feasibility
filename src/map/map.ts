import { Map as MapLibreMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

const BANGKOK_CENTER: [number, number] = [100.56, 13.73]
const START_ZOOM = 16
const START_PITCH = 50

export function createMap(container: HTMLElement) {
  const map = new MapLibreMap({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    canvasContextAttributes: { antialias: true },
    center: BANGKOK_CENTER,
    zoom: START_ZOOM,
    pitch: START_PITCH,
  })
  const setMercator = () => map.setProjection({ type: 'mercator' })
  map.on('style.load', setMercator)
  let removed = false
  return {
    map,
    teardown: () => {
      if (removed) return
      removed = true
      map.off('style.load', setMercator)
      map.remove()
    },
  }
}
