import type { CheckContext, CheckRule, RawCheck } from './check-values'
import { number, numeric } from './check-values'
import { frontageChainM } from './frontage'

// Calculated remedies only; a road can't be widened by the design, so that is never suggested.
function accessSuggestion(rule: CheckRule, c: CheckContext, requiredM: number, chainM: number) {
  const needM = number(rule, 'frontageM'),
    throughM2 = number(rule, 'areaThroughM2'),
    widthM = number(rule, 'widthM')
  const short = `Frontage is ${(needM - chainM).toFixed(2)} m short on roads at least ${requiredM} m wide`
  const smaller = requiredM > widthM && frontageChainM(c.edges, widthM) >= needM
  if (!smaller) return short
  const excessM2 = c.metrics.gfaM2 - throughM2
  return `${short}; or reduce floor area by ${excessM2.toFixed(2)} m² to ${throughM2.toLocaleString('en-US')} m², where a ${widthM} m road qualifies`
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
    actual: `${chainM.toFixed(2)} m continuous frontage on roads ≥ ${requiredM} m`,
    limit: `≥ ${needM.toFixed(2)} m frontage on a road ≥ ${requiredM} m`,
  }
  if (check.status !== 'fail') return described
  return { ...described, suggestion: accessSuggestion(rule, c, requiredM, chainM) }
}
