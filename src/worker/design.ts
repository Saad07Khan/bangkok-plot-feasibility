import { formatMetres, formatAreaM2 } from '../types/format'
import type { ConceptResult } from '../geometry/concepts'
import { checks, notApplicableCheck } from '../geometry/checks'
import type { LocalEdge } from '../geometry/plot'
import type { RoadCells } from '../geometry/roads'
import type { GeometryPolicy, Regime } from '../geometry/setbacks'
import { pickRules } from '../rules/rules'
import type { Rule } from '../rules/rules'
import type { BuildingType } from '../types/plot'
import type { Design, FloorViolation, NotEvaluated } from '../types/results'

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

export function toDesign(
  concept: ConceptResult,
  context: DesignContext,
  violations: readonly FloorViolation[],
) {
  const rules = designRules(context, concept.ruleClass)
  const outsideM2 = violations.reduce((sum, violation) => sum + violation.outsideEnvelopeM2, 0)
  const applicable = checks(rules, {
    floors: concept.floors,
    requestedFloorCount: concept.requestedFloorCount,
    metrics: concept.metrics,
    buildingClass: concept.buildingClass,
    edges: context.edges,
    roadCells: context.roadCells,
    policy: context.policy,
    buildingType: context.buildingType,
    cornerReview: context.cornerReview,
  }).map((check) =>
    check.status === 'fail' &&
    (check.category === 'height' || check.category === 'setbacks') &&
    outsideM2 > 0
      ? { ...check, detail: `${formatAreaM2(outsideM2)} outside the envelope` }
      : check,
  )
  const selectedIds = new Set(rules.map((rule) => rule.id))
  const excluded = context.rules
    .filter((rule) => !selectedIds.has(rule.id))
    .map((rule) => {
      const reason =
        rule.id === 'side-solid'
          ? 'Walls are modelled with openings'
          : rule.id === 'side-openings'
            ? 'High-rise setbacks govern'
            : (rule.id.startsWith('road-') && rule.id !== 'road-access') ||
                rule.id === 'bangkok-road'
              ? 'Road width or building size is outside this tier'
              : `Under ${formatMetres(context.policy.highRiseM)}, not high-rise; below ${formatAreaM2(context.policy.extraLargeM2)}, not extra-large`
      return notApplicableCheck(rule, reason)
    })
  const list = [...applicable, ...excluded]
  const failing = list.filter((check) => check.status === 'fail' && check.id !== 'design-fit')
  const fits = concept.floors.length > 0 && list.every((check) => check.status !== 'fail')
  // Concept notes are kept only to explain a design that doesn't fit.
  const notes = [
    ...(fits ? [] : concept.notes),
    ...(failing.length ? [`Fails: ${failing.map((check) => check.label).join(', ')}.`] : []),
  ]
  const design: Design = {
    id: concept.id,
    name: concept.name,
    concept: concept.concept,
    fits,
    note: notes.length ? notes.join(' ') : null,
    floors: concept.floors,
    violations,
    metrics: concept.metrics,
    checks: list,
    buildingClass: concept.buildingClass,
  }
  return { design, rules }
}
