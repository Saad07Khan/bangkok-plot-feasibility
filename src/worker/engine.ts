import type { EngineRequest, EngineResult } from '../types/engine'
import { preparePlot } from '../geometry/plot'
import { polygonArea } from '../geometry/polygons'
import { buildDesign } from '../geometry/designs'
import { checks } from '../geometry/checks'
import { meshBuffers } from '../geometry/mesh'
import { loadRules, pickRules } from '../rules/rules'
import { policyFor } from './policy'

export function run(request: EngineRequest): EngineResult {
  const plot = preparePlot(request.plot)
  if (plot.issues.length) return { id: request.id, kind: 'invalid', issues: plot.issues }
  const allRules = loadRules(),
    policy = policyFor(allRules)
  const plotAreaM2 = polygonArea([{ outer: plot.ring, holes: [] }])
  const built = buildDesign(plot.ring, plot.edges, plotAreaM2, policy)
  const selected = new Map(
    plot.edges
      .filter((e) => e.widthM !== null)
      .flatMap((e) =>
        pickRules(
          request.buildingType,
          e.widthM ?? 0,
          built.fixedClass
            ? { highRise: true, large: true, extraLarge: true }
            : built.buildingClass,
          allRules,
        ),
      )
      .map((r) => [r.id, r]),
  )
  const rules = [...selected.values()]
  const design = {
    id: 'maximum-floor-area',
    name: built.fixedClass ? 'Maximum floor area (fixed high-rise concept)' : 'Maximum floor area',
    concept: 'tower' as const,
    note: null,
    floors: built.floors,
    metrics: built.metrics,
    buildingClass: built.buildingClass,
    checks: checks(rules, {
      floors: built.floors,
      metrics: built.metrics,
      buildingClass: built.buildingClass,
      edges: plot.edges,
      policy,
    }),
  }
  return {
    id: request.id,
    kind: 'ok',
    origin: plot.origin,
    plotAreaM2,
    envelope: built.envelope,
    rules,
    designs: [{ ...design, fits: design.checks.every((check) => check.status !== 'fail') }],
    roads: [],
    notEvaluated: [],
    meshes: { envelope: meshBuffers(built.envelope), designs: [meshBuffers(design.floors)] },
  }
}
