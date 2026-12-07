import type { Check, CheckStatus, Design } from '../types/results'
import { fixtureResult } from './fixtureResult'
import { statusLine } from './statusLine'

const base = fixtureResult.designs[0]
const sample = base?.checks[0]
if (!base || !sample) throw new Error('Missing fixture design')
const plot = { ring: [], roads: [] }

const design = (statuses: readonly CheckStatus[]): Design => ({
  ...base,
  checks: statuses.map((status, i): Check => ({ ...sample, id: String(i), status })),
})

const input = (over: Partial<Parameters<typeof statusLine>[0]>) => ({
  plot,
  result: fixtureResult,
  engineError: null,
  design: base,
  ...over,
})

describe('statusLine', () => {
  it('asks for a plot when none exists', () => {
    expect(statusLine(input({ plot: null, result: null, design: null }))).toEqual({
      tone: 'empty',
      text: 'Draw your plot on the map',
    })
  })

  it('is blank while the first result is pending', () => {
    expect(statusLine(input({ result: null, design: null }))).toBeNull()
  })

  it('joins every plot issue into one alert line', () => {
    expect(
      statusLine(
        input({
          result: { id: 2, kind: 'invalid', issues: ['too-small', 'no-road-edge'] },
          design: null,
        }),
      ),
    ).toEqual({
      tone: 'error',
      text: 'This plot is too small. Draw a larger plot. Choose a road edge on the map.',
    })
  })

  it('puts an engine error before other status and keeps plot issues', () => {
    expect(statusLine(input({ engineError: 'Worker unavailable', design: null }))).toEqual({
      tone: 'error',
      text: 'Could not update the design. Worker unavailable',
    })
    expect(
      statusLine(
        input({
          engineError: 'Worker unavailable',
          result: { id: 2, kind: 'invalid', issues: ['too-small'] },
          design: null,
        }),
      )?.text,
    ).toBe(
      'Could not update the design. Worker unavailable This plot is too small. Draw a larger plot.',
    )
  })

  it('marks the design on screen as the last valid one while the plot is invalid', () => {
    expect(
      statusLine(input({ result: { id: 2, kind: 'invalid', issues: ['self-intersecting'] } })),
    ).toEqual({
      tone: 'error',
      text: 'Plot edges cross. Move a corner to fix them. Showing the last valid result.',
    })
  })

  it('counts failures, singular and plural', () => {
    expect(statusLine(input({ design: design(['fail', 'warn']) }))).toEqual({
      tone: 'fail',
      text: '1 calculated check fails · 1 item cannot be assessed',
    })
    expect(statusLine(input({ design: design(['fail', 'fail']) }))?.text).toBe(
      '2 calculated checks fail',
    )
  })

  it('passes modeled checks with the review count', () => {
    expect(statusLine(input({ design: design(['pass', 'warn', 'warn']) }))).toEqual({
      tone: 'pass',
      text: 'Passes modeled checks · 2 items cannot be assessed',
    })
    expect(statusLine(input({ design: design(['pass']) }))?.text).toBe('Passes modeled checks')
  })

  it('says plainly when no concept was generated', () => {
    expect(statusLine(input({ result: { ...fixtureResult, designs: [] }, design: null }))).toEqual({
      tone: 'fail',
      text: 'No concept fits this plot',
    })
  })
})
