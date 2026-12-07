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
    for (const text of [
      'Plot A condo',
      'Fits',
      '8,512.00 m²',
      '4.26',
      '24.00 m',
      '8',
      '1,064.00 m²',
    ])
      expect(within(first).getByText(text)).toBeTruthy()
    for (const label of ['GFA', 'FAR', 'Height', 'Floors', 'Footprint'])
      expect(within(first).getByText(label)).toBeTruthy()
    expect(screen.queryByText(/No concept fits/)).toBeNull()
  })

  it('shows the picture for each concept and building type', () => {
    const store = fixtureStore()
    render(<ConceptsPanel store={store} />)
    const sources = () =>
      screen.getAllByRole('img', { name: /concept picture/ }).map((img) => img.getAttribute('src'))
    expect(sources()).toEqual([
      `/concepts/condo-${tower.concept}.webp`,
      `/concepts/condo-${lowRise.concept}.webp`,
    ])
    act(() => store.getState().setBuildingType('house'))
    expect(sources()).toEqual([
      `/concepts/house-${tower.concept}.webp`,
      `/concepts/house-${lowRise.concept}.webp`,
    ])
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

it('draws each design floor stack and updates it with the live result', () => {
  const store = fixtureStore()
  const { container } = render(<ConceptsPanel store={store} />)
  const drawings = container.querySelectorAll('[data-concept-drawing]')
  expect(drawings).toHaveLength(2)
  expect(drawings[0]?.querySelectorAll('[data-floor]')).toHaveLength(tower.floors.length)
  expect(drawings[1]?.querySelectorAll('[data-floor]')).toHaveLength(lowRise.floors.length)
  const oneFloor = { ...tower, floors: tower.floors.slice(0, 1) }
  act(() => store.setState({ result: { ...fixtureResult, designs: [oneFloor] } }))
  expect(container.querySelectorAll('[data-floor]')).toHaveLength(1)
  act(() => store.setState({ result: { ...fixtureResult, designs: [{ ...tower, floors: [] }] } }))
  expect(container.querySelector('[data-concept-drawing]')).toBeNull()
})

it('omits informational notes from fitting concepts and retains failure reasons', () => {
  const note = 'Over 2 storeys or 8.0 m, the road setback tier applies.'
  render(<ConceptsPanel store={fixtureStore([{ ...tower, note }, failing])} />)
  expect(screen.queryByText(note)).toBeNull()
  expect(screen.getByText(failing.note)).toBeTruthy()
})
