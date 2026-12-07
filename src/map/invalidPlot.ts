import type { FeatureCollection, LineString } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { cross } from '../geometry/plot'
import { localRing } from './plotShape'
import type { PlotInput } from '../types/plot'

export const INVALID_PLOT_SOURCE = 'invalid-plot-evidence'
export const EMPTY_INVALID_PLOT: FeatureCollection<LineString> = {
  type: 'FeatureCollection',
  features: [],
}

export function crossingEdges(plot: PlotInput | null): FeatureCollection<LineString> {
  const origin = plot?.ring[0]
  if (!plot || !origin) return EMPTY_INVALID_PLOT
  const local = localRing(plot.ring, origin)
  const crossed = new Set<number>()
  for (let i = 0; i < local.length; i++) {
    const a = local[i],
      b = local[(i + 1) % local.length]
    if (!a || !b) continue
    for (let j = i + 2; j < local.length; j++) {
      if (i === 0 && j === local.length - 1) continue
      const c = local[j],
        d = local[(j + 1) % local.length]
      if (c && d && cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) {
        crossed.add(i)
        crossed.add(j)
      }
    }
  }
  return {
    type: 'FeatureCollection',
    features: [...crossed].flatMap((index) => {
      const a = plot.ring[index],
        b = plot.ring[(index + 1) % plot.ring.length]
      return a && b
        ? [
            {
              type: 'Feature' as const,
              properties: {},
              geometry: { type: 'LineString' as const, coordinates: [[...a], [...b]] },
            },
          ]
        : []
    }),
  }
}

export const INVALID_PLOT_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'invalid-plot-crossing',
    type: 'line',
    source: INVALID_PLOT_SOURCE,
    paint: { 'line-color': '#dc2626', 'line-width': 6 },
  },
]
