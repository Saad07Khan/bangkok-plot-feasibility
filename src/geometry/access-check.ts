import { formatAreaM2, formatMetres } from '../types/format'
import type { CheckContext, CheckRule, RawCheck } from './check-values'
import { number, numeric } from './check-values'
import { frontageChainM } from './frontage'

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
  return { ...described, suggestion: accessSuggestion(rule, c, requiredM, chainM) }
}
