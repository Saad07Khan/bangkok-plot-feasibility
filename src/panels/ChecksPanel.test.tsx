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
const group = (name: RegExp) => screen.getByRole('button', { name })
const region = (button: HTMLElement) =>
  document.getElementById(button.getAttribute('aria-controls') ?? '')

describe('ChecksPanel', () => {
  it('groups checks in the inspector order with counts', () => {
    render(<ChecksPanel store={fixtureStore()} />)
    const titles = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(titles).toEqual([
      expect.stringMatching(/^Zoning/),
      expect.stringMatching(/^Classification/),
      expect.stringMatching(/^Roads/),
      expect.stringMatching(/^Setbacks/),
      expect.stringMatching(/^Height/),
      expect.stringMatching(/^FAR and open space/),
      expect.stringMatching(/^Fire and access/),
    ])
    expect(group(/^FAR and open space/).textContent).toContain('2 pass')
    expect(group(/^Roads/).textContent).toContain('1 to review')
  })

  it('hides empty categories and keeps warn-only groups closed', () => {
    const roadsOnly = tower.checks.filter((check) => check.category === 'roads')
    render(<ChecksPanel store={fixtureStore([withChecks(roadsOnly)])} />)
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(1)
    const roads = group(/^Roads/)
    expect(roads.textContent).toContain('1 to review')
    expect(roads.getAttribute('aria-expanded')).toBe('false')
    expect(region(roads)?.hidden).toBe(true)
  })

  it('opens a group with a failure and toggles from the keyboard button', () => {
    const checks = tower.checks.map((check) =>
      check.id === 'far' ? { ...check, status: 'fail' as const } : check,
    )
    render(<ChecksPanel store={fixtureStore([withChecks(checks)])} />)
    const far = group(/^FAR and open space/)
    expect(far.textContent).toContain('1 pass · 1 fail')
    expect(far.getAttribute('aria-expanded')).toBe('true')
    expect(group(/^Zoning/).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(far)
    expect(far.getAttribute('aria-expanded')).toBe('false')
  })

  it('opens a group that gains a failure in a later result', () => {
    const store = fixtureStore()
    render(<ChecksPanel store={store} />)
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
    fireEvent.click(group(/^FAR and open space/))
    const row = screen.getByText('Floor area ratio').closest('li')
    if (!row) throw new Error('Missing row')
    const facts = [...row.querySelectorAll('th, td')].map((el) => el.textContent)
    expect(facts).toEqual([
      'Actual',
      'Required',
      'Margin',
      '4.26',
      '8:1',
      '7,488 m² below the limit',
    ])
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

  it('reads warn as Review, never Pass', () => {
    render(<ChecksPanel store={fixtureStore()} />)
    const row = screen.getByText('Road connection').closest('li')
    if (!row) throw new Error('Missing row')
    expect(within(row).getByText('Review')).toBeTruthy()
    expect(within(row).queryByText('Pass')).toBeNull()
  })

  it('shows a suggestion as a plain line only when present, with no apply button', () => {
    const suggestion = 'Reduce floor area by 400 m², then recheck.'
    const checks = tower.checks.map((check) =>
      check.id === 'far' ? { ...check, status: 'fail' as const, suggestion } : check,
    )
    render(<ChecksPanel store={fixtureStore([withChecks(checks)])} />)
    expect(screen.getByText(suggestion).closest('li')?.textContent).toContain('Floor area ratio')
    expect(screen.getAllByText(/recheck/)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /apply/i })).toBeNull()
  })

  it('keeps long labels and margins whole in the row', () => {
    const label = 'A very long check label that should wrap inside the side panel without loss'
    const margin = 'A long margin explaining exactly how far over the limit this design sits today'
    const first = tower.checks[0]
    if (!first) throw new Error('Missing check')
    render(<ChecksPanel store={fixtureStore([withChecks([{ ...first, label, margin }])])} />)
    expect(screen.getByText(label)).toBeTruthy()
    expect(screen.getByText(margin)).toBeTruthy()
  })

  it('renders nothing without a selected design', () => {
    const { container } = render(<ChecksPanel store={fixtureStore([])} />)
    expect(container.textContent).toBe('')
  })
})
