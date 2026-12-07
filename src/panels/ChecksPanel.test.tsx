import { loadRules } from '../rules/rules'
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import type { Check, Design } from '../types/results'
import { ChecksPanel } from './ChecksPanel'
import { fixtureResult } from './fixtureResult'
import { fixtureDesign, fixtureStore } from './fixtureStore'

afterEach(cleanup)

const tower = fixtureDesign(0)
const withChecks = (checks: readonly Check[]): Design => ({ ...tower, checks })
const group = (name: RegExp) => {
  const header = screen.getAllByRole('button', { name }).find((button) => !button.closest('li'))
  if (!header) throw new Error(`Missing group ${name}`)
  return header
}
const openRow = (label: string) =>
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }))

describe('ChecksPanel', () => {
  it('groups checks in the inspector order with counts', () => {
    render(<ChecksPanel store={fixtureStore()} />)
    const titles = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(titles).toEqual([
      expect.stringMatching(/^Setbacks/),
      expect.stringMatching(/^Height/),
      expect.stringMatching(/^FAR and open space/),
      expect.stringMatching(/^Classification/),
    ])
    expect(group(/^FAR and open space/).textContent).toContain('2 pass')
    expect(screen.queryByText('Road connection')).toBeNull()
  })

  it('moves warn-only categories out of the calculated groups', () => {
    const roadsOnly = tower.checks.filter((check) => check.category === 'roads')
    render(<ChecksPanel store={fixtureStore([withChecks(roadsOnly)])} />)
    expect(screen.queryByRole('heading', { level: 4 })).toBeNull()
  })

  it('opens a group with a failure and toggles from the keyboard button', () => {
    const checks = tower.checks.map((check) =>
      check.id === 'far' ? { ...check, status: 'fail' as const } : check,
    )
    render(<ChecksPanel store={fixtureStore([withChecks(checks)])} />)
    const far = group(/^FAR and open space/)
    expect(far.textContent).toContain('1 pass|1 fail')
    expect(far.getAttribute('aria-expanded')).toBe('true')
    expect(group(/^Height/).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(far)
    expect(far.getAttribute('aria-expanded')).toBe('false')
  })

  it('opens a group that gains a failure in a later result', () => {
    const store = fixtureStore()
    render(<ChecksPanel store={store} />)
    fireEvent.click(group(/^Height/))
    expect(group(/^Height/).getAttribute('aria-expanded')).toBe('false')
    const failing = withChecks(
      tower.checks.map((check) =>
        check.category === 'height' ? { ...check, status: 'fail' as const } : check,
      ),
    )
    act(() => store.setState({ result: { ...fixtureResult, designs: [failing] } }))
    expect(group(/^Height/).getAttribute('aria-expanded')).toBe('true')
  })

  it('shows actual, required, margin, status, source link and rule tip on each row', () => {
    render(<ChecksPanel store={fixtureStore()} />)
    openRow('Floor area ratio')
    const row = screen.getByText('Floor area ratio').closest('li')
    if (!row) throw new Error('Missing row')
    const facts = [...row.querySelectorAll('th, td')].map((el) => el.textContent)
    expect(facts).toEqual(['Actual', 'Required', '4.26', '8:1'])
    expect(row.querySelector('[data-status]')?.getAttribute('data-status')).toBe('pass')
    const link = within(row).getByRole('link')
    expect(link.getAttribute('href')).toBe(fixtureResult.rules[0]?.source.url)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.textContent).toContain('ข้อ 17')
    const tip = within(row)
      .getByRole('button', { name: 'About Floor area ratio' })
      .getAttribute('aria-describedby')
    expect(document.getElementById(tip ?? '')?.textContent).toContain('8:1')
  })

  it('does not present unknown evidence as a calculated pass or failure', () => {
    render(<ChecksPanel store={fixtureStore()} />)
    expect(screen.queryByText('Road connection')).toBeNull()
    expect(screen.queryByText('Review')).toBeNull()
  })

  it('shows a suggestion as a plain line only when present, with no apply button', () => {
    const suggestion = 'Reduce floor area by 400 m², then recheck.'
    const checks = tower.checks.map((check) =>
      check.id === 'far' ? { ...check, status: 'fail' as const, suggestion } : check,
    )
    render(<ChecksPanel store={fixtureStore([withChecks(checks)])} />)
    expect(
      screen.getByText((text) => text.includes(suggestion)).closest('li')?.textContent,
    ).toContain('Floor area ratio')
    expect(screen.getAllByText(/recheck/)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /apply/i })).toBeNull()
  })

  it('keeps long labels and margins whole in the row', () => {
    const label = 'A very long check label that should wrap inside the side panel without loss'
    const margin = 'A long margin explaining exactly how far over the limit this design sits today'
    const first = tower.checks[0]
    if (!first) throw new Error('Missing check')
    render(<ChecksPanel store={fixtureStore([withChecks([{ ...first, label, margin }])])} />)
    const toggle = screen.getByText(label).closest('button')
    if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle)
    expect(screen.getByText(label)).toBeTruthy()
    expect(screen.queryByText(margin)).toBeNull()
  })

  it('keeps the one-line summary short by dropping bracketed qualifiers', () => {
    const first = tower.checks[0]
    if (!first) throw new Error('Missing check')
    const actual = '379.29 m² (largest floor basis)'
    render(
      <ChecksPanel store={fixtureStore([withChecks([{ ...first, actual, status: 'fail' }])])} />,
    )
    const summary = document.querySelector('[data-summary]')
    expect(summary?.textContent).toContain('379.29 m²')
    expect(summary?.textContent).not.toContain('basis')
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('cell')[0]?.textContent).toBe('379.29 m²')
    expect(within(table).getByText('Largest floor basis')).toBeTruthy()
  })

  it('renders nothing without a selected design', () => {
    const { container } = render(<ChecksPanel store={fixtureStore([])} />)
    expect(container.textContent).toBe('')
  })
})

it('keeps the short requirement in the cell and full rule wording in the tooltip', () => {
  const rule = loadRules().find((rule) => rule.id === 'zone')
  const check = tower.checks.find((check) => check.id === 'zone')
  if (!rule || !check) throw new Error('Missing zone')
  const store = fixtureStore([withChecks([{ ...check, status: 'pass', limit: rule.value }])])
  store.setState({
    result: {
      ...fixtureResult,
      designs: [withChecks([{ ...check, status: 'pass', limit: rule.value }])],
      rules: [rule],
    },
  })
  render(<ChecksPanel store={store} />)
  openRow('Zone')
  const row = screen.getByText('Zone').closest('li')
  expect(row?.querySelectorAll('td')[1]?.textContent).toBe('Zone ย.10')
  const info = within(row!).getByRole('button', { name: 'About Zone' })
  expect(
    document.getElementById(info.getAttribute('aria-describedby') ?? '')?.textContent,
  ).toContain(rule.value)
})

it('leaves definition differences empty and keeps reconciliation notes in the tip', () => {
  const source = tower.checks[0]?.source
  if (!source) throw new Error('Missing source')
  const note = 'Reconciled from floor areas / land'
  render(
    <ChecksPanel
      store={fixtureStore([
        withChecks([
          {
            id: 'far-definition',
            category: 'zoning',
            label: 'FAR definition',
            status: 'pass',
            actual: '4.26',
            limit: 'GFA / land area',
            margin: note,
            source,
          },
        ]),
      ])}
    />,
  )
  openRow('FAR definition')
  const row = screen.getByText('FAR definition').closest('li')
  expect(row?.querySelectorAll('td')).toHaveLength(2)
  const info = within(row!).getByRole('button', { name: 'About FAR definition' })
  expect(
    document.getElementById(info.getAttribute('aria-describedby') ?? '')?.textContent,
  ).toContain(note)
})

it('uses applicability columns and an informational tag for classification', () => {
  render(<ChecksPanel store={fixtureStore()} />)
  openRow('High-rise building')
  const row = screen.getByText('High-rise building').closest('li')
  expect([...(row?.querySelectorAll('th') ?? [])].map((cell) => cell.textContent)).toEqual([
    'Actual',
    'Applies when',
    'Applies',
  ])
  expect(row?.querySelectorAll('td')[2]?.textContent).toBe('Yes')
  expect(row?.querySelector('[data-status]')?.getAttribute('data-status')).toBe('info')
})

it('moves excluded checks into one closed section after the main groups', () => {
  const excluded = {
    ...tower.checks[0],
    id: 'excluded',
    label: 'Excluded rule',
    category: 'setbacks',
    status: 'info',
    actual: '',
    limit: 'Full requirement',
    margin: '',
    notApplicableReason: 'Under 23 m, not high-rise',
  }
  const source = tower.checks[0]?.source
  if (!source) throw new Error('Missing source')
  render(
    <ChecksPanel
      store={fixtureStore([
        withChecks([
          ...tower.checks,
          { ...excluded, source, category: 'setbacks', status: 'info' },
        ]),
      ])}
    />,
  )
  const summary = screen.getByText('Not applicable to this design')
  expect(summary.closest('details')?.open).toBe(false)
  expect(summary.closest('details')?.textContent).toContain('Under 23 m, not high-rise')
  expect(screen.getByText('Excluded rule').closest('details')).toBe(summary.closest('details'))
})

it('reveals a closed group and check from a failure request', () => {
  const checks = tower.checks.map((check) =>
    check.id === 'far' ? { ...check, status: 'fail' as const, numericGap: '3.20 m² over' } : check,
  )
  const store = fixtureStore([withChecks(checks)])
  const { rerender } = render(<ChecksPanel store={store} />)
  const row = screen.getByRole('button', { name: /^Floor area ratio/ })
  fireEvent.click(row)
  fireEvent.click(group(/^FAR and open space/))
  rerender(
    <ChecksPanel store={store} reveal={{ designId: tower.id, checkId: 'far', request: 1 }} />,
  )
  expect(group(/^FAR and open space/).getAttribute('aria-expanded')).toBe('true')
  expect(row.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(row)
  expect(screen.getByText('3.20 m² over')).toBeTruthy()
  expect(screen.queryByRole('columnheader', { name: 'Difference' })).toBeNull()
})

it('selects passing and failing calculated checks from the row or status, but not stale results', () => {
  const store = fixtureStore()
  render(<ChecksPanel store={store} />)
  fireEvent.click(screen.getByRole('button', { name: 'Show Floor area ratio on the map' }))
  expect(store.getState().selectedCheckId).toBe('far')
  fireEvent.click(screen.getByRole('button', { name: /^Height from road$/ }))
  expect(store.getState().selectedCheckId).toBe('height-road')
  act(() => {
    store.setState({ pending: true, selectedCheckId: null })
  })
  fireEvent.click(screen.getByRole('button', { name: /^Floor area ratio$/ }))
  expect(store.getState().selectedCheckId).toBeNull()
})
