import { groundSetbacks } from '../geometry/ground-setbacks'
import type { EngineOk, EngineRequest, EngineResult } from '../types/engine'
import type { Design } from '../types/results'
import type { BuildingType } from '../types/plot'
import { preparePlot } from '../geometry/plot'
import type { LocalEdge } from '../geometry/plot'
import { polygonArea } from '../geometry/polygons'
import { buildConcepts, combinedEnvelope } from '../geometry/concepts'
import { siteFor } from '../geometry/designs'
import { meshBuffers } from '../geometry/mesh'
import { roadStrips } from '../geometry/road-strips'
import { loadRules } from '../rules/rules'
import { applicableNotices, loadNotices } from '../rules/not-evaluated'
import { policyFor } from './policy'
import { generatedControls, overrideConcept } from '../geometry/overrides'
import { toDesign } from './design'
import { floorViolations, partitionFloors } from '../geometry/violations'
import { failureMeshes, withOutline } from '../geometry/failure-meshes'
import { heightPlane } from '../geometry/height-plane'

type Data = {
  readonly rules: ReturnType<typeof loadRules>
  readonly policy: ReturnType<typeof policyFor>
  readonly notices: ReturnType<typeof loadNotices>
}
let data: Data | undefined

// Rule files are parsed once, on first use, so a bad file surfaces as a run error with its message.
function loaded(): Data {
  if (data) return data
  const rules = loadRules()
  data = { rules, policy: policyFor(rules), notices: loadNotices() }
  return data
}

function notEvaluated(type: BuildingType, edges: readonly LocalEdge[], designs: readonly Design[]) {
  const built = designs.filter((d) => d.floors.length)
  return applicableNotices(loaded().notices.notEvaluated, {
    buildingType: type,
    roadCount: edges.filter((e) => e.widthM !== null).length,
    anyHighRise: built.some((d) => d.buildingClass.highRise),
    anySpecial: built.some((d) => d.buildingClass.highRise || d.buildingClass.extraLarge),
    maxGfaM2: Math.max(0, ...built.map((d) => d.metrics.gfaM2)),
  })
}

export function run(request: EngineRequest): EngineResult {
  const plot = preparePlot(request.plot)
  if (plot.issues.length) return { id: request.id, kind: 'invalid', issues: plot.issues }
  const { rules: allRules, policy, notices } = loaded()
  const plotAreaM2 = polygonArea([{ outer: plot.ring, holes: [] }])
  const site = siteFor(plot.ring, plot.edges, plotAreaM2, policy)
  const baselines = buildConcepts(site, request.buildingType)
  const concepts = baselines.map((concept) =>
    concept.id === request.selectedDesignId && request.overrides
      ? overrideConcept(site, request.buildingType, concept, request.overrides)
      : concept,
  )
  const context = {
    edges: plot.edges,
    roadCells: site.roadCells,
    policy,
    buildingType: request.buildingType,
    rules: allRules,
    cornerReview: notices.reviewChecks.find((notice) => notice.id === 'corner-height'),
  }
  const built = concepts.map((concept, index) => {
    const violations = floorViolations(site, concept.ruleClass, concept.floors, concept.envelope)
    const built = toDesign(concept, context, violations)
    const baseline = baselines[index]
    return baseline
      ? { ...built, design: { ...built.design, generated: generatedControls(baseline) } }
      : built
  })
  const designs = built.map((b) => b.design)
  const usedIds = new Set(built.flatMap((b) => b.rules.map((rule) => rule.id)))
  const envelope = combinedEnvelope(concepts)
  const roads = roadStrips(plot.ring, plot.edges)
  const partitions = designs.map((design) => partitionFloors(design.floors, design.violations))
  const normal = partitions.map((partition) => meshBuffers(partition.inside))
  const unmarked = designs.map((design, i) =>
    partitions[i]?.outside.length ? meshBuffers(design.floors) : (normal[i] ?? meshBuffers([])),
  )
  const highlights = designs.map((design, i) =>
    failureMeshes(site, design, allRules, request.buildingType, unmarked[i] ?? meshBuffers([])),
  )
  const result: EngineOk = {
    id: request.id,
    kind: 'ok',
    setbacks: groundSetbacks(plot.ring, plot.edges, envelope[0]?.area ?? []),
    origin: plot.origin,
    plotAreaM2,
    envelope,
    rules: allRules.filter((rule) => usedIds.has(rule.id)),
    designs,
    roads,
    notEvaluated: notEvaluated(request.buildingType, plot.edges, designs),
    meshes: {
      envelope: meshBuffers(envelope),
      designs: normal,
      unmarked,
      checkHighlights: highlights.map((item) => item.highlights),
      outside: partitions.map((partition, i) => {
        const outside = meshBuffers(partition.outside)
        const outline = highlights[i]?.outline
        return outline ? withOutline(outside, outline) : outside
      }),
      heightPlane: heightPlane(site, roads),
    },
  }
  return result
}
