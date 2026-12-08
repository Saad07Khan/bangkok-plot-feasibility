import type { PlotFixture } from '../fixtures/plots'
import { unproject } from '../geometry/projection'
import type { LngLat } from '../types/geometry'

// roadAngleDeg: direction of the sample's road edge, counter-clockwise from east.
export type SampleSite = { readonly centre: LngLat; readonly roadAngleDeg: number }

// Spots inside ย.10 (BMA subzones 4 and 7) clear of other streets, facing a real street in the OpenFreeMap tiles, 2026-12-08.
const SUBZONE_4_SOI_49: SampleSite = { centre: [100.576095, 13.737635], roadAngleDeg: -175.07 }
const SUBZONE_7: SampleSite = { centre: [100.566662, 13.728022], roadAngleDeg: 64.22 }
const SUBZONE_4_NORTH: SampleSite = { centre: [100.574005, 13.744541], roadAngleDeg: 83.88 }

export const SAMPLE_SITES: Readonly<Record<PlotFixture['id'], SampleSite>> = {
  A: SUBZONE_4_SOI_49,
  B: SUBZONE_7,
  C: SUBZONE_4_NORTH,
  D: SUBZONE_7,
  E: SUBZONE_4_NORTH,
  F: SUBZONE_4_SOI_49,
}

function bboxCentre(ring: PlotFixture['ring']) {
  const xs = ring.map((p) => p.x),
    ys = ring.map((p) => p.y)
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  }
}

// bearingDeg turns the map so the road edge sits at the bottom of the screen.
export function placeSample(fixture: PlotFixture): {
  fixture: PlotFixture
  centre: LngLat
  bearingDeg: number
} {
  const site = SAMPLE_SITES[fixture.id]
  const angle = (site.roadAngleDeg * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const pivot = bboxCentre(fixture.ring)
  const ring = fixture.ring.map(({ x, y }) => ({
    x: (x - pivot.x) * cos - (y - pivot.y) * sin,
    y: (x - pivot.x) * sin + (y - pivot.y) * cos,
  }))
  return {
    fixture: { ...fixture, ring },
    centre: unproject(bboxCentre(ring), site.centre),
    bearingDeg: -site.roadAngleDeg,
  }
}
