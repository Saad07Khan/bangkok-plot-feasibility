import { FillRule, intersectD } from 'clipper2-ts'
import type { DesignOverrides } from '../types/engine'
import type { BuildingType } from '../types/plot'
import type { ConceptResult } from './concepts'
import type { Site } from './designs'
import { classify, regimeFor } from './designs'
import { buildEnvelope, FLOOR_HEIGHT_M } from './envelope'
import { inset, insetToArea } from './footprint'
import { metrics } from './metrics'
import { paths, polygonArea, polygons, PRECISION } from './polygons'
import { setbacks } from './setbacks'

const CLASS_PASSES = 3

export function generatedControls(concept: ConceptResult): Required<DesignOverrides> {
  return {
    floorCount: concept.metrics.floorCount,
    floorHeightM: FLOOR_HEIGHT_M,
    footprintInsetM: 0,
    coverage: concept.metrics.coverage,
  }
}

// Attempted floors keep their full height and area so checks can report the excess.
export function overrideConcept(
  site: Site,
  type: BuildingType,
  baseline: ConceptResult,
  values: DesignOverrides,
): ConceptResult {
  if (!Object.keys(values).length) return baseline
  const count = values.floorCount ?? baseline.metrics.floorCount
  const heightM = values.floorHeightM ?? FLOOR_HEIGHT_M
  let regime = baseline.ruleClass
  let built = baseline
  for (let pass = 0; pass < CLASS_PASSES; pass++) {
    const floors = Array.from({ length: count }, (_, index) => {
      const baseM = index * heightM
      const required = setbacks(site.ring, site.edges, regime, baseM + heightM, index, site.policy)
      const original = baseline.floors[index]?.area ?? baseline.floors[0]?.area ?? []
      const plate =
        values.coverage === undefined
          ? polygons(intersectD(paths(required), paths(original), FillRule.NonZero, PRECISION))
          : insetToArea(required, values.coverage * site.plotAreaM2)
      const area = values.footprintInsetM ? inset(plate, values.footprintInsetM) : plate
      return { index, baseM, heightM, area, areaM2: polygonArea(area) }
    }).filter((floor) => floor.areaM2 > 0)
    const m = metrics(site.plotAreaM2, floors)
    const actual = regimeFor(type, m, site.policy)
    built = {
      ...baseline,
      requestedFloorCount: count,
      floors,
      metrics: m,
      buildingClass: classify(m, site.policy),
      ruleClass: actual,
      envelope: buildEnvelope(site.ring, site.edges, actual, site.policy, Infinity, site.roadCells),
      notes: floors.length
        ? floors.length < count
          ? [
              `${count} floors requested, but only ${floors.length} fit the footprint inset and setbacks.`,
            ]
          : []
        : ['No floor fits: the footprint inset or coverage leaves no buildable area.'],
    }
    if (JSON.stringify(regime) === JSON.stringify(actual)) return built
    regime = actual
  }
  return {
    ...built,
    notes: [
      ...built.notes,
      'The building class does not settle after the edit. Review the class and setbacks.',
    ],
  }
}
