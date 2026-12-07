import type { BuildingType } from '../types/plot'
import type { Design, Floor, MeshBuffers } from '../types/results'
import type { Site } from './designs'
import type { CheckContext, CheckRule } from './check-values'
import { number } from './check-values'
import { heightCut } from './envelope'
import { meshBuffers } from './mesh'
import { polygonArea, polygons, unionAreas } from './polygons'
import { edgeStrip } from './setbacks'
import { edgeLimitM } from './spatial-checks'
import { differenceAreas, intersectAreas, partitionFloors } from './violations'

const AREA_ERROR_M2 = 0.005
const GROUND_OUTLINE_M = 0.05

export function footprintOutline(floors: readonly Floor[]): MeshBuffers {
  const footprint = unionAreas(floors.map((floor) => floor.area))
  const edges: number[] = []
  for (const polygon of footprint)
    for (const ring of [polygon.outer, ...polygon.holes])
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        if (b) edges.push(a.x, a.y, GROUND_OUTLINE_M, b.x, b.y, GROUND_OUTLINE_M)
      })
  return {
    positions: new Float32Array(),
    indices: new Uint32Array(),
    edges: new Float32Array(edges),
  }
}

export function withOutline(mesh: MeshBuffers, outline: MeshBuffers): MeshBuffers {
  const edges = new Float32Array(mesh.edges.length + outline.edges.length)
  edges.set(mesh.edges)
  edges.set(outline.edges, mesh.edges.length)
  return { ...mesh, edges }
}

export function failureMeshes(
  site: Site,
  design: Design,
  rules: readonly CheckRule[],
  buildingType: BuildingType,
  unmarked: MeshBuffers,
) {
  const result: Record<string, { design: MeshBuffers; outside: MeshBuffers }> = {}
  const context: CheckContext = {
    floors: design.floors,
    metrics: design.metrics,
    buildingClass: design.buildingClass,
    edges: site.edges,
    roadCells: site.roadCells,
    policy: site.policy,
    buildingType,
    cornerReview: undefined,
  }
  let outline: MeshBuffers | undefined
  let height: { design: MeshBuffers; outside: MeshBuffers } | undefined
  for (const check of design.checks) {
    if (check.status !== 'fail' || !check.visual || check.visual.kind === 'roads') continue
    if (check.visual.kind === 'footprint') {
      outline ??= footprintOutline(design.floors)
      result[check.id] = { design: unmarked, outside: outline }
      continue
    }
    const rule = rules.find((rule) => rule.id === check.id)
    if (!rule) continue
    if (check.category === 'height' && height) {
      result[check.id] = height
      continue
    }
    let gfaM2 = 0
    const masks = design.floors.map((floor) => {
      gfaM2 += floor.areaM2
      const outside =
        check.category === 'height'
          ? differenceAreas(
              floor.area,
              heightCut(floor.area, site.roadCells, floor.baseM + floor.heightM, site.policy),
            )
          : check.id === 'far' || check.id === 'national-far'
            ? gfaM2 > site.plotAreaM2 * number(rule, 'ratio') + 1e-7
              ? floor.area
              : []
            : intersectAreas(
                floor.area,
                unionAreas(
                  site.edges.flatMap((edge) => {
                    const limitM = edgeLimitM(rule, floor, edge, context)
                    return limitM === undefined ? [] : [polygons(edgeStrip(edge, limitM))]
                  }),
                ),
              )
      const areaM2 = polygonArea(outside)
      return {
        floorIndex: floor.index,
        outsideEnvelope: areaM2 > AREA_ERROR_M2 ? outside : [],
        outsideEnvelopeM2: areaM2,
        exceedsFar: false,
      }
    })
    const split = partitionFloors(design.floors, masks)
    const buffers = { design: meshBuffers(split.inside), outside: meshBuffers(split.outside) }
    result[check.id] = buffers
    if (check.category === 'height') height = buffers
  }
  return { highlights: result, outline }
}
