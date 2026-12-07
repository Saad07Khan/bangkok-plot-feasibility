import type { BuildingType } from '../types/plot'
import type { BuildingClass, Concept, Floor, Metrics } from '../types/results'
import type { BuiltConcept, ConceptLimits, Site } from './designs'
import { buildConcept, classify, regimeFor } from './designs'
import { FLOOR_HEIGHT_M } from './envelope'
import { polygonArea, unionAreas } from './polygons'
import type { GeometryPolicy, Regime } from './setbacks'

const MAX_CLASS_PASSES = 3
// Extra-large starts at equality, so a design meant to stay below keeps this margin under it.
const BELOW_THRESHOLD_M2 = 0.01
const SAME_FLOOR_M2 = 0.01
const UNLIMITED: ConceptLimits = { maxFloors: Infinity, maxGfaM2: Infinity }
const ORDINARY: BuildingClass = { highRise: false, large: false, extraLarge: false }

type Plan = {
  readonly concept: Concept
  readonly name: string
  readonly regime: Regime
  readonly limits: ConceptLimits
}

type Attempt = { readonly regime: Regime; readonly built: BuiltConcept; readonly actual: Regime }

export type ConceptResult = BuiltConcept & {
  readonly requestedFloorCount?: number
  readonly id: Concept
  readonly concept: Concept
  readonly name: string
  readonly buildingClass: BuildingClass
  // The regime from the design's own height and area, which picks the rules it is checked against.
  readonly ruleClass: Regime
  readonly notes: readonly string[]
}

const special = (r: Regime) => r.highRise || r.extraLarge
const sameSetbacks = (a: Regime, b: Regime) =>
  special(a) === special(b) && a.roadTiers === b.roadTiers
const strictness = (r: Regime) => (special(r) ? 2 : 0) + (r.roadTiers ? 1 : 0)
const metres = (value: number) => `${value.toFixed(1)} m`
const squareMetres = (value: number) => `${Math.round(value).toLocaleString('en-US')} m²`

function belowSpecial(p: GeometryPolicy): ConceptLimits {
  return {
    maxFloors: Math.ceil(p.highRiseM / FLOOR_HEIGHT_M) - 1,
    maxGfaM2: p.extraLargeM2 - BELOW_THRESHOLD_M2,
  }
}

function plans(type: BuildingType, p: GeometryPolicy): readonly [Plan, Plan] {
  if (type === 'house')
    return [
      {
        concept: 'low-rise',
        name: `${p.tierStoreysOver}-storey house`,
        regime: { ...ORDINARY, roadTiers: false },
        limits: {
          maxFloors: Math.min(p.tierStoreysOver, Math.floor(p.tierHeightOverM / FLOOR_HEIGHT_M)),
          maxGfaM2: p.largeM2,
        },
      },
      {
        concept: 'tower',
        name: 'Tallest house',
        regime: { ...ORDINARY, roadTiers: true },
        limits: belowSpecial(p),
      },
    ]
  return [
    {
      concept: 'low-rise',
      name: 'Low-rise block',
      regime: { ...ORDINARY, roadTiers: true },
      limits: belowSpecial(p),
    },
    {
      concept: 'tower',
      name: 'Tower',
      regime: { ...ORDINARY, highRise: true, roadTiers: true },
      limits: UNLIMITED,
    },
  ]
}

// Rebuilds with the class each pass finds until it holds; a cycle falls back to the strictest setbacks tried.
function resolve(site: Site, type: BuildingType, plan: Plan) {
  const attempts: Attempt[] = []
  let regime = plan.regime
  for (let pass = 0; pass < MAX_CLASS_PASSES; pass++) {
    const built = buildConcept(site, regime, plan.limits)
    const attempt = { regime, built, actual: regimeFor(type, built.metrics, site.policy) }
    if (sameSetbacks(attempt.actual, regime)) return { attempt, settled: true }
    attempts.push(attempt)
    if (attempts.some((a) => sameSetbacks(a.regime, attempt.actual))) break
    regime = attempt.actual
  }
  const [strictest] = [...attempts].sort((a, b) => strictness(b.regime) - strictness(a.regime))
  if (!strictest) throw new Error('Class resolution made no attempt')
  return { attempt: strictest, settled: false }
}

const stricterName = (regime: Regime) => (special(regime) ? 'high-rise' : 'road-tier')

function classNote(regime: Regime, m: Metrics): string {
  const stricter = stricterName(regime)
  if (!m.floorCount)
    return `No floor fits with ${stricter} setbacks, and with the looser setbacks the design grows back into that class.`
  return `The building class doesn't settle: with ${stricter} setbacks this design is ${metres(m.heightM)} and ${squareMetres(m.gfaM2)}, below that class, but with the looser setbacks it grows back into it. Shown with the stricter ${stricter} setbacks.`
}

function settledNote(plan: Plan, type: BuildingType, attempt: Attempt, p: GeometryPolicy) {
  const m = attempt.built.metrics
  if (!m.floorCount)
    return 'No floor fits: the setbacks and the road height limit leave no buildable ground for this concept.'
  if (plan.concept === 'tower' && type === 'condo' && !special(attempt.actual))
    return `This plot can't reach the high-rise class (${metres(m.heightM)}, ${squareMetres(m.gfaM2)}; high-rise starts at ${metres(p.highRiseM)} or ${squareMetres(p.extraLargeM2)}), so ordinary setbacks apply.`
  if (type === 'house' && attempt.actual.roadTiers)
    return `Over ${p.tierStoreysOver} storeys or ${metres(p.tierHeightOverM)}, the road setback tier applies, and the side setback is ${metres(p.sideUpperM)} from storey ${p.sideStoreys + 1}.`
  return null
}

function sameFloors(a: readonly Floor[], b: readonly Floor[]): boolean {
  return (
    a.length === b.length &&
    a.every((floor, i) => Math.abs(floor.areaM2 - (b[i]?.areaM2 ?? -1)) <= SAME_FLOOR_M2)
  )
}

function conceptFor(site: Site, type: BuildingType, plan: Plan): ConceptResult {
  const { attempt, settled } = resolve(site, type, plan)
  const note = settled
    ? settledNote(plan, type, attempt, site.policy)
    : classNote(attempt.regime, attempt.built.metrics)
  return {
    ...attempt.built,
    id: plan.concept,
    concept: plan.concept,
    name: plan.name,
    buildingClass: classify(attempt.built.metrics, site.policy),
    ruleClass: attempt.actual,
    notes: note ? [note] : [],
  }
}

export function buildConcepts(
  site: Site,
  type: BuildingType,
): readonly [ConceptResult, ConceptResult] {
  const [lowPlan, towerPlan] = plans(type, site.policy)
  const low = conceptFor(site, type, lowPlan),
    tower = conceptFor(site, type, towerPlan)
  if (!low.floors.length || !sameFloors(low.floors, tower.floors)) return [low, tower]
  const same =
    'Both concepts give the same floors on this plot: its setbacks and limits leave room for only one shape.'
  return [
    { ...low, notes: [...low.notes, same] },
    { ...tower, notes: [...tower.notes, same] },
  ]
}

export function combinedEnvelope(concepts: readonly ConceptResult[]): readonly Floor[] {
  const count = Math.max(0, ...concepts.map((c) => c.envelope.length))
  return Array.from({ length: count }, (_, index) => {
    const floors = concepts.flatMap((c) => c.envelope[index] ?? [])
    const [first] = floors
    if (!first) throw new Error(`Envelope floor ${index} is missing from every concept`)
    if (floors.length === 1) return first
    const area = unionAreas(floors.map((floor) => floor.area))
    return { ...first, area, areaM2: polygonArea(area) }
  })
}
