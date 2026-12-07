import { formatAreaM2, formatMetres } from '../types/format'
import type { CheckContext, CheckRule, RawCheck } from './check-values'
import { number, numeric } from './check-values'
import { frontageChainM, frontageChain } from './frontage'
import type { Check } from '../types/results'

// Calculated remedies only; a road can't be widened by the design, so that is never suggested.
function accessSuggestion(rule: CheckRule, c: CheckContext, requiredM: number, chainM: number) {
  const needM = number(rule, 'frontageM'),
    throughM2 = number(rule, 'areaThroughM2'),
    widthM = number(rule, 'widthM')
  const short = `Frontage is ${formatMetres(needM - chainM)} short on roads at least ${formatMetres(requiredM)} wide`
  const smaller = requiredM > widthM && frontageChainM(c.edges, widthM) >= needM
  if (!smaller) return short
  const excessM2 = c.metrics.gfaM2 - throughM2
  return `${short}; or reduce floor area by ${formatAreaM2(excessM2)} to ${formatAreaM2(throughM2)}, where a ${formatMetres(widthM)} road qualifies`
}

// MR33 ข้อ 2: frontage is the longest continuous chain of road edges that are each wide enough.
export function roadAccessCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const needM = number(rule, 'frontageM')
  const requiredM =
    c.metrics.gfaM2 > number(rule, 'areaThroughM2') ? number(rule, 'wideM') : number(rule, 'widthM')
  const chainM = frontageChainM(c.edges, requiredM)
  const check = numeric(rule, chainM, needM, true, 'm frontage')
  const described = {
    ...check,
    actual: `${formatMetres(chainM)} continuous frontage on roads ≥ ${formatMetres(requiredM)}`,
    limit: `≥ ${formatMetres(needM)} frontage on a road ≥ ${formatMetres(requiredM)}`,
  }
  if (check.status !== 'fail') return described
  const roads = c.edges.filter((edge) => edge.widthM !== null)
  const narrow = roads.filter((edge) => (edge.widthM ?? 0) < requiredM)
  const widestM = Math.max(0, ...roads.map((edge) => edge.widthM ?? 0))
  const physicalM = frontageChainM(c.edges, 0)
  const widthOnly = chainM === 0 && narrow.length > 0
  const explanation = widthOnly
    ? `The widest entered road is ${formatMetres(widestM)}; this design needs a road at least ${formatMetres(requiredM)} wide.${physicalM < needM ? ` The longest continuous frontage is also only ${formatMetres(physicalM)}; at least ${formatMetres(needM)} is required.` : ''}`
    : `The longest continuous frontage on roads at least ${formatMetres(requiredM)} wide is ${formatMetres(chainM)}; at least ${formatMetres(needM)} is required.${narrow.length ? ' Other marked roads are too narrow to count.' : ''}`
  const visualRoads: Extract<NonNullable<Check['visual']>, { kind: 'roads' }>['roads'] = [
    ...narrow.map((edge) => ({
      key: edge.key,
      actual: edge.widthM ?? 0,
      required: requiredM,
      reason: 'width' as const,
    })),
    ...frontageChain(c.edges, requiredM).keys.map((key) => ({
      key,
      actual: chainM,
      required: needM,
      reason: 'frontage' as const,
    })),
  ]
  const tier =
    requiredM > number(rule, 'widthM')
      ? ` Total floor area exceeds ${formatAreaM2(number(rule, 'areaThroughM2'))}, so the wider-road tier applies.`
      : ''
  return {
    ...described,
    ...(widthOnly
      ? {
          actual: `${formatMetres(widestM)} widest entered road`,
          numeric: { actual: widestM, limit: requiredM, minimum: true, unit: 'm road width' },
          limit: `≥ ${formatMetres(requiredM)} road width`,
          margin: `-${formatMetres(requiredM - widestM)} road width`,
          numericGap: `${formatMetres(requiredM - widestM)} short`,
        }
      : {}),
    explanation: explanation + tier,
    failureSummary: widthOnly
      ? `${formatMetres(widestM)} road; ${formatMetres(requiredM)} required`
      : `${formatMetres(needM - chainM)} frontage short`,
    visual: { kind: 'roads', roads: visualRoads },
    suggestion: widthOnly
      ? `Verify the public-road width and this design's road access before proceeding.${requiredM > number(rule, 'widthM') ? ` ${accessSuggestion(rule, c, requiredM, chainM)}` : ''}`
      : accessSuggestion(rule, c, requiredM, chainM),
  }
}
