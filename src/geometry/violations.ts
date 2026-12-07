import { booleanOpDWithPolyTree, ClipType, FillRule, PolyTreeD, type PolyPathD } from 'clipper2-ts'
import type { MultiPolygon } from '../types/geometry'
import type { Floor, FloorViolation } from '../types/results'
import type { Site } from './designs'
import type { Regime } from './setbacks'
import { edgeSetback, setbacks } from './setbacks'
import { legalAreaAt } from './envelope'
import { paths, polygonArea, PRECISION } from './polygons'

const AREA_ERROR_M2 = 0.005
const FAR_ERROR_M2 = 1e-7

// The tree preserves clipping ownership when millimetre rounding leaves coincident sliver boundaries.
function booleanAreas(
  subject: MultiPolygon,
  clip: MultiPolygon,
  operation: ClipType,
): MultiPolygon {
  const tree = new PolyTreeD()
  booleanOpDWithPolyTree(operation, paths(subject), paths(clip), tree, FillRule.NonZero, PRECISION)
  const result: {
    outer: NonNullable<PolyPathD['poly']>
    holes: NonNullable<PolyPathD['poly']>[]
  }[] = []
  const visit = (node: PolyPathD) => {
    if (node.poly && !node.isHole) {
      const holes = Array.from({ length: node.count }, (_, i) => node.child(i).poly).filter(
        (ring): ring is NonNullable<typeof ring> => ring !== null,
      )
      result.push({ outer: node.poly, holes })
    }
    for (let i = 0; i < node.count; i++) visit(node.child(i))
  }
  visit(tree)
  return result
}

export const differenceAreas = (subject: MultiPolygon, clip: MultiPolygon): MultiPolygon =>
  booleanAreas(subject, clip, ClipType.Difference)
export const intersectAreas = (subject: MultiPolygon, clip: MultiPolygon): MultiPolygon =>
  booleanAreas(subject, clip, ClipType.Intersection)

export function floorViolations(
  site: Site,
  regime: Regime,
  floors: readonly Floor[],
  envelope: readonly Floor[] = [],
): readonly FloorViolation[] {
  const setbackCache = new Map<string, MultiPolygon>()
  const legalCache = new Map<string, MultiPolygon>()
  const { ring, edges, policy, roadCells } = site
  let gfaM2 = 0
  return floors.map((floor) => {
    const topM = floor.baseM + floor.heightM
    const signature = edges
      .map((edge) => edgeSetback(edge, regime, topM, floor.index, policy))
      .join(',')
    const existing = envelope.find(
      (candidate) =>
        candidate.index === floor.index &&
        candidate.baseM === floor.baseM &&
        candidate.heightM === floor.heightM,
    )
    let setback = setbackCache.get(signature)
    if (!setback && !existing) {
      setback = setbacks(ring, edges, regime, topM, floor.index, policy)
      setbackCache.set(signature, setback)
    }
    const key = `${signature}:${topM}`
    let legal = existing?.area ?? legalCache.get(key)
    if (!legal) {
      legal = legalAreaAt(ring, edges, regime, policy, topM, floor.index, roadCells, setback)
      legalCache.set(key, legal)
    }
    const outside = differenceAreas(floor.area, legal)
    const areaM2 = polygonArea(outside)
    gfaM2 += floor.areaM2
    return {
      floorIndex: floor.index,
      outsideEnvelope: areaM2 > AREA_ERROR_M2 ? outside : [],
      outsideEnvelopeM2: areaM2 > AREA_ERROR_M2 ? areaM2 : 0,
      exceedsFar: gfaM2 - site.plotAreaM2 * policy.far > FAR_ERROR_M2,
    }
  })
}

export function partitionFloors(floors: readonly Floor[], violations: readonly FloorViolation[]) {
  const inside: Floor[] = [],
    outside: Floor[] = []
  floors.forEach((floor, i) => {
    const violation = violations[i]
    if (!violation) throw new Error('Missing floor violation')
    const red = violation.exceedsFar ? floor.area : violation.outsideEnvelope
    if (!red.length) {
      inside.push(floor)
      return
    }
    const blue = violation.exceedsFar ? [] : differenceAreas(floor.area, red)
    if (blue.length) inside.push({ ...floor, area: blue, areaM2: polygonArea(blue) })
    outside.push({ ...floor, area: red, areaM2: polygonArea(red) })
  })
  return { inside, outside }
}
