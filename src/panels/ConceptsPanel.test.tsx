// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { ConceptsPanel } from './ConceptsPanel'
import { fixtureResult } from './fixtureResult'
import { fixtureDesign, fixtureStore } from './fixtureStore'

afterEach(cleanup)

const tower = fixtureDesign(0)
const lowRise = fixtureDesign(1)
const failing = { ...lowRise, fits: false, note: 'Setbacks leave no room for this concept.' }

describe('ConceptsPanel', () => {
  it('shows one card per design with its numbers', () => {
    render(<ConceptsPanel store={fixtureStore()} />)
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(2)
    const [first] = cards
    if (!first) throw new Error('Missing card')
    for (const text of ['Plot A condo', 'Fits', '8,512 m²', '4.26', '24 m', '8', '1,064 m²'])
      expect(within(first).getByText(text)).toBeTruthy()
    for (const label of ['GFA', 'FAR', 'Height', 'Floors', 'Footprint'])
      expect(within(first).getByText(label)).toBeTruthy()
    expect(screen.queryByText(/No concept fits/)).toBeNull()
  })

  it('selects a design on click and marks it', () => {
    const store = fixtureStore()
    render(<ConceptsPanel store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'Plot A low-rise' }))
    expect(store.getState().selectedDesignId).toBe(lowRise.id)
    expect(
      screen.getByRole('button', { name: 'Plot A low-rise' }).getAttribute('aria-pressed'),
    ).toBe('true')
    expect(screen.getByRole('button', { name: 'Plot A condo' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
  })

  it('keeps the selection when a new result has the same ids', () => {
    const store = fixtureStore()
    render(<ConceptsPanel store={store} />)
    act(() => store.getState().selectDesign(lowRise.id))
    act(() => {
      const id = store.getState().beginRequest()
      store.getState().applyResult({ ...fixtureResult, id })
    })
    expect(
      screen.getByRole('button', { name: 'Plot A low-rise' }).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('shows a failing design as not fitting with its note', () => {
    render(<ConceptsPanel store={fixtureStore([tower, failing])} />)
    const card = screen.getByRole('button', { name: 'Plot A low-rise' }).closest('li')
    if (!card) throw new Error('Missing card')
    expect(within(card).getByText('Does not fit')).toBeTruthy()
    expect(within(card).queryByText('Fits')).toBeNull()
    expect(within(card).getByText(failing.note)).toBeTruthy()
    expect(screen.queryByText(/No concept fits/)).toBeNull()
  })

  it('never shows a design with a failing check as fitting', () => {
    const contradictory = {
      ...tower,
      checks: tower.checks.map((check) => ({ ...check, status: 'fail' as const })),
    }
    render(<ConceptsPanel store={fixtureStore([contradictory])} />)
    expect(screen.getByText('Does not fit')).toBeTruthy()
    expect(screen.queryByText('Fits')).toBeNull()
  })

  it('says so in one line when no design fits', () => {
    render(<ConceptsPanel store={fixtureStore([{ ...tower, fits: false }, failing])} />)
    expect(screen.getByText('No concept fits this plot.')).toBeTruthy()
    expect(screen.getAllByText('Does not fit')).toHaveLength(2)
  })

  it('handles one design and zero designs', () => {
    const one = fixtureStore([tower])
    const { unmount } = render(<ConceptsPanel store={one} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    unmount()
    render(<ConceptsPanel store={fixtureStore([])} />)
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.getByText('No concept fits this plot.')).toBeTruthy()
  })

  it('renders nothing without an ok result', () => {
    const store = fixtureStore()
    store.setState({ result: { id: 2, kind: 'invalid', issues: ['too-small'] } })
    const { container } = render(<ConceptsPanel store={store} />)
    expect(container.textContent).toBe('')
  })
})
