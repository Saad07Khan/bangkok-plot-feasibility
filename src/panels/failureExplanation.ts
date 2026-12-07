import type { Check } from '../types/results'
import { formatAreaM2, formatMetres, formatNumber } from '../types/format'

const OPEN_LAND = new Set([
  'osr',
  'open-space-floor',
  'high-rise-open-space',
  'bangkok-open-space',
  'open-space-governing',
])

export type FailureText = { problem: string; action?: string }

function sentence(text: string | undefined) {
  if (!text) return undefined
  return /[.!?]$/.test(text) ? text : `${text}.`
}

export function failureText(check: Check): FailureText | undefined {
  if (check.status !== 'fail') return undefined
  if (check.explanation && (check.id === 'road-access' || check.id === 'design-fit')) {
    const action =
      check.id === 'road-access'
        ? [
            sentence(check.suggestion),
            'Use a wider road or longer frontage, or keep the tower below high-rise height.',
          ]
            .filter(Boolean)
            .join(' ')
        : sentence(check.suggestion)
    const gap =
      check.id === 'road-access' && check.numeric
        ? ` ${formatMetres(Math.abs(check.numeric.limit - check.numeric.actual))} short of the required ${check.numeric.unit === 'm road width' ? 'road width' : 'continuous frontage'}.`
        : ''
    return { problem: `${check.explanation}${gap}`, action }
  }
  const numeric = check.numeric
  if (!numeric)
    return {
      problem:
        check.explanation ??
        (check.failureSummary ? `${check.label}: ${check.failureSummary}.` : check.margin),
      action: sentence(check.suggestion),
    }
  const difference = Math.abs(numeric.actual - numeric.limit)
  if (check.id === 'height-road' || check.id === 'bangkok-height')
    return {
      problem: `${formatMetres(difference)} too tall for its distance from the road.`,
      action: `Lower it by ${formatMetres(difference)} or step upper floors back.`,
    }
  if (OPEN_LAND.has(check.id))
    return {
      problem: `${formatAreaM2(difference)} too little open land.`,
      action: 'Shrink the footprint or cut floor area.',
    }
  if (check.id === 'far' || check.id === 'national-far')
    return {
      problem: `Floor area ratio is ${formatNumber(difference)} over the limit.`,
      action: sentence(check.suggestion) ?? 'Cut floor area.',
    }
  if (check.category === 'setbacks' && numeric.unit === 'm') {
    const boundary =
      check.id.startsWith('road-') || check.id === 'bangkok-road' ? 'the road' : 'the boundary'
    return {
      problem: `${formatMetres(difference)} too close to ${boundary}.`,
      action: `Move those walls back ${formatMetres(difference)}.`,
    }
  }
  return {
    problem: `${check.label} is ${formatNumber(difference)} ${numeric.unit} ${numeric.minimum ? 'below its minimum' : 'over its limit'}.`,
    action: sentence(check.suggestion),
  }
}

export function failureExplanation(check: Check): string | undefined {
  const text = failureText(check)
  return text && [text.problem, text.action].filter(Boolean).join(' ')
}
