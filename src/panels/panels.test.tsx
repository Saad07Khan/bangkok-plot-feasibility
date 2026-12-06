// @vitest-environment jsdom
import { vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../App'
import { appStore, createAppStore } from '../state/store'
import type { PlotIssue } from '../types/plot'
import { InputsPanel } from './InputsPanel'
import { RulesPanel } from './RulesPanel'
import { DesignPanel } from './DesignPanel'
import { StatusPanel } from './StatusPanel'
import { fixtureResult } from './fixtureResult'

vi.mock('../map/MapView', () => ({ MapView: () => <div data-testid="map-view" /> }))
vi.mock('../render/attach', () => ({ attachRenderLayer: vi.fn() }))

function fixtureStore() {
  const store = createAppStore()
  store.setState({
    plot: {
      ring: [],
      roads: [
        { key: 'south', widthM: 12 },
        { key: 'west', widthM: 20 },
      ],
    },
    result: fixtureResult,
    selectedDesignId: fixtureResult.designs[0]?.id ?? null,
  })
  return store
}

afterEach(() => {
  cleanup()
  appStore.setState(appStore.getInitialState(), true)
})

describe('InputsPanel', () => {
  it('shows the inputs and explicit assumptions', () => {
    render(<InputsPanel store={fixtureStore()} />)
    expect(screen.getByRole('radio', { name: 'Condo' }).getAttribute('checked')).not.toBeNull()
    expect(screen.getByRole('spinbutton', { name: 'Road width' }).getAttribute('value')).toBe('12')
    expect(screen.getByText('Zone ย.10')).toBeTruthy()
    expect(screen.getByText(/Assumed for this plot/)).toBeTruthy()
    expect(screen.getByText(/3.0 m/)).toBeTruthy()
  })

  it('calls store actions for the building type, selected road width and removal', () => {
    const store = fixtureStore()
    const building = vi.spyOn(store.getState(), 'setBuildingType')
    const road = vi.spyOn(store.getState(), 'setRoad')
    const remove = vi.spyOn(store.getState(), 'removeRoad')
    render(<InputsPanel store={store} />)
    fireEvent.click(screen.getByRole('radio', { name: 'House' }))
    expect(building).toHaveBeenCalledWith('house')
    fireEvent.change(screen.getByRole('combobox', { name: 'Road edge' }), {
      target: { value: 'west' },
    })
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '8' } })
    expect(road).toHaveBeenCalledWith('west', 8)
    fireEvent.click(screen.getByRole('button', { name: 'Remove road' }))
    expect(remove).toHaveBeenCalledWith('west')
    expect(screen.getByRole('spinbutton').getAttribute('value')).toBe('12')
  })

  it('shows the road edge selected on the map', () => {
    const store = fixtureStore()
    store.getState().selectRoad('west')
    render(<InputsPanel store={store} />)
    expect(screen.getByRole('spinbutton', { name: 'Road width' }).getAttribute('value')).toBe('20')
  })

  it('keeps invalid and cleared widths visible for correction', () => {
    render(<InputsPanel store={fixtureStore()} />)
    for (const value of ['0', '-1', '']) {
      fireEvent.change(screen.getByRole('spinbutton'), { target: { value } })
      expect(screen.getByText('Enter a road width greater than zero.')).toBeTruthy()
    }
  })

  it('handles no road and removal of the selected edge from the store', () => {
    const store = fixtureStore()
    render(<InputsPanel store={store} />)
    act(() => store.getState().removeRoad('south'))
    expect(screen.getByRole('spinbutton').getAttribute('value')).toBe('20')
    act(() => store.getState().removeRoad('west'))
    expect(screen.queryByRole('spinbutton')).toBeNull()
    expect(screen.getByText('Choose a road edge on the map.')).toBeTruthy()
  })
})

it('renders every applied rule with its value, clause, status and source link', () => {
  render(<RulesPanel store={fixtureStore()} />)
  for (const rule of fixtureResult.rules) {
    const row = screen.getByRole('row', { name: new RegExp(rule.label) })
    expect(within(row).getByText(rule.value)).toBeTruthy()
    const source = within(row).getByRole('link')
    expect(source.getAttribute('href')).toBe(rule.source.url)
    expect(source.textContent).toContain(rule.source.clause)
    expect(source.textContent).toContain(rule.source.status)
  }
})

it('renders all selected design metrics with icons and all check margins', () => {
  const store = fixtureStore()
  const { container } = render(<DesignPanel store={store} />)
  expect(screen.getByRole('heading', { name: 'Plot A condo' })).toBeTruthy()
  for (const value of [
    '2,000 m²',
    '1,064 m²',
    '8,512 m²',
    '4.26',
    '936 m²',
    '11%',
    '53.2%',
    '24 m',
    '8',
  ]) {
    expect(screen.getByText(value)).toBeTruthy()
  }
  expect(container.querySelectorAll('[data-icon-badge]')).toHaveLength(9)
  for (const check of fixtureResult.designs[0]?.checks ?? []) {
    const item = within(screen.getByRole('list')).getByText(check.label).closest('li')
    expect(item?.textContent).toContain(check.margin)
    expect(item?.querySelector('[data-status]')?.getAttribute('data-status')).toBe(check.status)
  }
})

it('explains each check with its rule text, or its limit when no rule matches, and the source', () => {
  render(<DesignPanel store={fixtureStore()} />)
  const tip = (label: string) => {
    const id = screen
      .getByRole('button', { name: `About ${label}` })
      .getAttribute('aria-describedby')
    return document.getElementById(id ?? '')?.textContent ?? ''
  }
  expect(tip('Floor area ratio')).toContain('8:1')
  expect(tip('Floor area ratio')).toContain(fixtureResult.rules[0]?.source.clause ?? 'missing')
  expect(tip('Road connection')).toContain('Continues to a public road at least 10 m wide')
})

it('uses the selected design and maps a failed check to Fail', () => {
  const store = fixtureStore()
  const first = fixtureResult.designs[0]
  if (!first) throw new Error('Missing fixture design')
  store.setState({
    selectedDesignId: 'other',
    result: {
      ...fixtureResult,
      designs: [
        first,
        {
          ...first,
          id: 'other',
          name: 'Other design',
          checks: first.checks.map((check) => ({ ...check, status: 'fail' })),
        },
      ],
    },
  })
  render(<DesignPanel store={store} />)
  expect(screen.getByRole('heading', { name: 'Other design' })).toBeTruthy()
  expect(screen.getAllByText('Fail').length).toBeGreaterThan(0)
})

const issues: readonly PlotIssue[] = [
  'too-few-points',
  'self-intersecting',
  'too-small',
  'no-road-edge',
  'bad-road-width',
]
const issueCopy = [
  'Add at least three plot corners.',
  'Plot edges cross. Move a corner to fix them.',
  'This plot is too small. Draw a larger plot.',
  'Choose a road edge on the map.',
  'Enter a road width greater than zero.',
]

describe('StatusPanel', () => {
  it.each(issues)('has specific, human copy for %s', (issue) => {
    const store = fixtureStore()
    store.setState({ result: { id: 1, kind: 'invalid', issues: [issue] } })
    render(<StatusPanel store={store} />)
    expect(screen.getByRole('alert').textContent).toBe(issueCopy[issues.indexOf(issue)])
    expect(screen.getByRole('alert').textContent).not.toContain('—')
  })

  it('shows one alert per issue and an engine error', () => {
    const store = fixtureStore()
    store.setState({
      result: { id: 1, kind: 'invalid', issues },
      engineError: 'Worker unavailable',
    })
    render(<StatusPanel store={store} />)
    expect(screen.getAllByRole('alert')).toHaveLength(issues.length + 1)
    expect(screen.getByText('Worker unavailable')).toBeTruthy()
  })

  it('shows nothing while updating and an empty state before drawing', () => {
    const store = createAppStore()
    render(<StatusPanel store={store} />)
    expect(screen.getByText('Draw your plot on the map')).toBeTruthy()
    act(() => store.setState({ plot: { ring: [], roads: [] }, pending: true }))
    expect(screen.queryByText(/Updating/)).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

it('lays out the map and store-backed panels without em dashes', () => {
  const { plot, result, selectedDesignId } = fixtureStore().getState()
  appStore.setState({ plot, result, selectedDesignId })
  const { container } = render(<App />)
  expect(screen.getByTestId('map-area')).toBeTruthy()
  expect(screen.getByRole('complementary', { name: 'Plot feasibility' })).toBeTruthy()
  expect(container.textContent).not.toContain('—')
  fireEvent.click(screen.getByRole('radio', { name: 'House' }))
  expect(appStore.getState().buildingType).toBe('house')
})
