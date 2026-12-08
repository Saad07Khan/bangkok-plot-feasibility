import type { EngineResult } from '../types/engine'
import type { PlotInput, PlotIssue } from '../types/plot'
import type { Design } from '../types/results'
import { countStatuses } from './checkGroups'

export type StatusTone = 'empty' | 'error' | 'fail' | 'pass'

export type StatusLine = { readonly tone: StatusTone; readonly text: string }

type Inputs = {
  readonly plot: PlotInput | null
  readonly result: EngineResult | null
  readonly engineError: string | null
  readonly design: Design | null
}

export const issueCopy: Record<PlotIssue, string> = {
  'too-few-points': 'Add at least three plot corners.',
  'self-intersecting': 'Plot edges cross. Move a corner to fix them.',
  'too-small': 'This plot is too small. Draw a larger plot.',
  'no-road-edge': 'Choose a road edge on the map.',
  'bad-road-width': 'Enter a road width greater than zero.',
}

function designLine(design: Design): StatusLine {
  const { fail } = countStatuses(design.checks)
  if (fail > 0)
    return {
      tone: 'fail',
      text: `${fail} calculated ${fail === 1 ? 'check fails' : 'checks fail'}`,
    }
  return { tone: 'pass', text: 'Passes modeled checks' }
}

export type ReviewChip = { readonly status: 'warn' | 'not-evaluated'; readonly text: string }

export function reviewChips(design: Design, notEvaluated: number): readonly ReviewChip[] {
  const { warn } = countStatuses(design.checks)
  const chips: ReviewChip[] = []
  if (warn > 0) chips.push({ status: 'warn', text: `${warn} require review` })
  if (notEvaluated > 0)
    chips.push({ status: 'not-evaluated', text: `${notEvaluated} not evaluated` })
  return chips
}

const STALE_COPY = 'Showing the last valid result.'

function errorLine({ result, engineError, design }: Inputs): StatusLine | null {
  const issues = result?.kind === 'invalid' ? result.issues.map((issue) => issueCopy[issue]) : []
  const parts = engineError ? [`Could not update the design. ${engineError}`, ...issues] : issues
  if (parts.length === 0) return null
  return { tone: 'error', text: [...parts, ...(design ? [STALE_COPY] : [])].join(' ') }
}

export function statusLine({ plot, result, engineError, design }: Inputs): StatusLine | null {
  const error = errorLine({ plot, result, engineError, design })
  if (error) return error
  if (!plot) return { tone: 'empty', text: 'Draw your plot on the map' }
  if (design) return designLine(design)
  if (result?.kind === 'ok') return { tone: 'fail', text: 'No concept fits this plot' }
  return null
}
