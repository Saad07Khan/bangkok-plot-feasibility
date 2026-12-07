import type { Check } from '../types/results'
import { formatAreaM2, formatMetres, formatNumber } from '../types/format'

const OPEN_LAND = new Set([
  'osr',
  'open-space-floor',
  'high-rise-open-space',
  'bangkok-open-space',
  'open-space-governing',
])

export function failureExplanation(check: Check): string | undefined {
  if (check.status !== 'fail') return undefined
  if (check.explanation && (check.id === 'road-access' || check.id === 'design-fit')) {
    const gap =
      check.id === 'road-access' && check.numeric
        ? ` This is ${formatMetres(Math.abs(check.numeric.limit - check.numeric.actual))} short of the required ${check.numeric.unit === 'm road width' ? 'road width' : 'continuous frontage'}.`
        : ''
    const lower =
      check.id === 'road-access'
        ? ' Or lower the tower below the high-rise height, so this rule no longer applies (other rules still do).'
        : ''
    return `${check.explanation}${gap}${check.suggestion ? ` ${check.suggestion}` : ''}${lower}`
  }
  const numeric = check.numeric
  if (!numeric)
    return [
      check.explanation ??
        (check.failureSummary ? `${check.label}: ${check.failureSummary}.` : check.margin),
      check.suggestion,
    ]
      .filter(Boolean)
      .join(' ')
  const difference = Math.abs(numeric.actual - numeric.limit)
  if (check.id === 'height-road' || check.id === 'bangkok-height')
    return `Part of the building is ${formatMetres(difference)} too tall for its distance from the road. Lower that part by at least ${formatMetres(difference)}, or step the upper floors back from the road.`
  if (OPEN_LAND.has(check.id))
    return `The design has ${formatAreaM2(difference)} too little open land. Leave at least ${formatAreaM2(difference)} more land uncovered: shrink the footprint, or cut floor area.`
  if (check.id === 'far' || check.id === 'national-far')
    return `The floor area ratio is ${formatNumber(difference)} above its limit.${check.suggestion ? ` ${check.suggestion}.` : ''}`
  if (check.category === 'setbacks' && numeric.unit === 'm') {
    const boundary =
      check.id.startsWith('road-') || check.id === 'bangkok-road' ? 'the road' : 'a plot boundary'
    return `The building is ${formatMetres(difference)} too close to ${boundary}. Move the affected walls back by at least ${formatMetres(difference)}, then recheck.`
  }
  return `${check.label} is ${formatNumber(difference)} ${numeric.unit} ${numeric.minimum ? 'below its minimum' : 'above its limit'}.${check.suggestion ? ` ${check.suggestion}.` : ''}`
}
