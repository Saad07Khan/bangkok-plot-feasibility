import type { ConceptResult } from '../geometry/concepts'
import { checks } from '../geometry/checks'
import type { LocalEdge } from '../geometry/plot'
import type { RoadCells } from '../geometry/roads'
import type { GeometryPolicy, Regime } from '../geometry/setbacks'
import { pickRules } from '../rules/rules'
import type { Rule } from '../rules/rules'
import type { BuildingType } from '../types/plot'
import type { Design, NotEvaluated } from '../types/results'

export type DesignContext = {
  readonly edges: readonly LocalEdge[]
  readonly roadCells: RoadCells
  readonly policy: GeometryPolicy
  readonly buildingType: BuildingType
  readonly rules: readonly Rule[]
  readonly cornerReview: NotEvaluated | undefined
}

// Each road edge picks its own width tier; the design is checked against all of them.
export function designRules(context: DesignContext, ruleClass: Regime): readonly Rule[] {
  const ids = new Set(
    context.edges.flatMap((edge) =>
      edge.widthM === null ? [] : pickRules(edge.widthM, ruleClass, context.rules).map((r) => r.id),
    ),
  )
  return context.rules.filter((rule) => ids.has(rule.id))
}

export function toDesign(concept: ConceptResult, context: DesignContext) {
  const rules = designRules(context, concept.ruleClass)
  const list = checks(rules, {
    floors: concept.floors,
    requestedFloorCount: concept.requestedFloorCount,
    metrics: concept.metrics,
    buildingClass: concept.buildingClass,
    edges: context.edges,
    roadCells: context.roadCells,
    policy: context.policy,
    buildingType: context.buildingType,
    cornerReview: context.cornerReview,
  })
  const failing = list.filter((check) => check.status === 'fail' && check.id !== 'design-fit')
  const notes = [
    ...concept.notes,
    ...(failing.length ? [`Fails: ${failing.map((check) => check.label).join(', ')}.`] : []),
  ]
  const design: Design = {
    id: concept.id,
    name: concept.name,
    concept: concept.concept,
    fits: concept.floors.length > 0 && list.every((check) => check.status !== 'fail'),
    note: notes.length ? notes.join(' ') : null,
    floors: concept.floors,
    metrics: concept.metrics,
    checks: list,
    buildingClass: concept.buildingClass,
  }
  return { design, rules }
}
