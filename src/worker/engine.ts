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
    const built = toDesign(concept, context)
    const baseline = baselines[index]
    return baseline
      ? { ...built, design: { ...built.design, generated: generatedControls(baseline) } }
      : built
  })
  const designs = built.map((b) => b.design)
  const usedIds = new Set(built.flatMap((b) => b.rules.map((rule) => rule.id)))
  const envelope = combinedEnvelope(concepts)
  const result: EngineOk = {
    id: request.id,
    kind: 'ok',
    setbacks: groundSetbacks(plot.ring, plot.edges, envelope[0]?.area ?? []),
    origin: plot.origin,
    plotAreaM2,
    envelope,
    rules: allRules.filter((rule) => usedIds.has(rule.id)),
    designs,
    roads: roadStrips(plot.ring, plot.edges),
    notEvaluated: notEvaluated(request.buildingType, plot.edges, designs),
    meshes: {
      envelope: meshBuffers(envelope),
      designs: designs.map((design) => meshBuffers(design.floors)),
    },
  }
  return result
}
