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
import { ChecksPanel } from './ChecksPanel'
import { ConceptsPanel } from './ConceptsPanel'
import { fixtureResult } from './fixtureResult'
import { fixtureStore } from './fixtureStore'

vi.mock('../map/MapView', () => ({ MapView: () => <div data-testid="map-view" /> }))
vi.mock('../render/attach', () => ({ attachRenderLayer: vi.fn() }))

afterEach(() => {
  cleanup()
  appStore.setState(appStore.getInitialState(), true)
})

describe('InputsPanel', () => {
  it('shows the inputs and explicit assumptions', () => {
    render(<InputsPanel store={fixtureStore()} />)
    expect(screen.getByRole('radio', { name: 'Condo' }).getAttribute('checked')).not.toBeNull()
    expect(screen.getByRole('slider', { name: 'Road width' }).getAttribute('value')).toBe('12')
    expect(screen.getByText('Zone ย.10')).toBeTruthy()
    expect(screen.queryByText(/Assumed for this plot/)).toBeNull()
    expect(screen.getByText(/3.00 m/)).toBeTruthy()
  })

  it.each([
    [[100.57089, 13.73772], /Inside ย\.10-4 on the BMA land-use plan/],
    [[100.4913, 13.75], /Outside ย\.10 on the BMA land-use plan/],
  ] as const)('says whether the plot at %j is in ย.10', ([lng, lat], text) => {
    const store = fixtureStore()
    const d = 0.0002
    store.setState({
      plot: {
        ring: [
          [lng, lat],
          [lng + d, lat],
          [lng + d, lat + d],
          [lng, lat + d],
        ],
        roads: [],
      },
    })
    render(<InputsPanel store={store} />)
    expect(screen.getByText(text)).toBeTruthy()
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
    fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })
    expect(road).toHaveBeenCalledWith('west', 8)
    fireEvent.click(screen.getByRole('button', { name: 'Remove road' }))
    expect(remove).toHaveBeenCalledWith('west')
    expect(screen.getByRole('slider').getAttribute('value')).toBe('12')
  })

  it('shows the road edge selected on the map', () => {
    const store = fixtureStore()
    store.getState().selectRoad('west')
    render(<InputsPanel store={store} />)
    expect(screen.getByRole('slider', { name: 'Road width' }).getAttribute('value')).toBe('20')
  })

  it('sets the road width with a slider in half metres, and flags a bad stored width', () => {
    const store = fixtureStore()
    render(<InputsPanel store={store} />)
    const slider = screen.getByRole('slider', { name: 'Road width' })
    expect(slider.getAttribute('min')).toBe('1')
    expect(slider.getAttribute('max')).toBe('60')
    expect(slider.getAttribute('step')).toBe('0.5')
    expect(screen.getByText('12.00 m')).toBeTruthy()
    act(() => store.getState().setRoad('south', Number.NaN))
    expect(screen.getByText('Enter a road width greater than zero.')).toBeTruthy()
  })

  it('handles no road and removal of the selected edge from the store', () => {
    const store = fixtureStore()
    render(<InputsPanel store={store} />)
    act(() => store.getState().removeRoad('south'))
    expect(screen.getByRole('slider').getAttribute('value')).toBe('20')
    act(() => store.getState().removeRoad('west'))
    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.getByText('Choose a road edge on the map.')).toBeTruthy()
  })

  it('asks for a road edge once when the status row already says so', () => {
    const store = fixtureStore()
    render(
      <>
        <StatusPanel store={store} />
        <InputsPanel store={store} />
      </>,
    )
    act(() => {
      store.getState().removeRoad('south')
      store.getState().removeRoad('west')
      const id = store.getState().beginRequest()
      store.getState().applyResult({ id, kind: 'invalid', issues: ['no-road-edge'] })
    })
    expect(screen.getAllByText(/Choose a road edge on the map\./)).toHaveLength(1)
  })
})

it('renders every applied rule with its value, clause, status and source link', () => {
  render(<RulesPanel store={fixtureStore()} />)
  for (const rule of fixtureResult.rules) {
    const row = screen.getByRole('row', { name: new RegExp(rule.label) })
    expect(within(row).getByText(rule.shortValue ?? rule.value)).toBeTruthy()
    const info = within(row).getByRole('button')
    const tip = document.getElementById(info.getAttribute('aria-describedby') ?? '')?.textContent
    expect(tip).toContain(rule.value)
    expect(tip?.toLowerCase()).toContain(rule.source.status.toLowerCase())
    const source = within(row).getByRole('link')
    expect(source.getAttribute('href')).toBe(rule.source.url)
    expect(source.textContent).toBe(`${rule.source.doc.split(' ')[0]} ${rule.source.clause}`)
  }
})

it('renders all selected design metrics with icons', () => {
  const store = fixtureStore()
  const { container } = render(<DesignPanel store={store} />)
  expect(screen.getByRole('heading', { name: 'Plot A condo' })).toBeTruthy()
  for (const value of [
    '2,000.00 m²',
    '1,064.00 m²',
    '8,512.00 m²',
    '4.26',
    '936.00 m²',
    '11.00%',
    '53.20%',
    '24.00 m',
    '8',
  ]) {
    expect(screen.getByText(value)).toBeTruthy()
  }
  const badges = [...container.querySelectorAll('[data-icon-badge]')]
  expect(badges).toHaveLength(9)
  expect(new Set(badges.map((badge) => badge.innerHTML)).size).toBe(9)
})

it('explains each check with its rule text, or its limit when no rule matches, and the source', () => {
  render(<ChecksPanel store={fixtureStore()} />)
  const tip = (label: string) => {
    const id = screen
      .getByRole('button', { name: `About ${label}`, hidden: true })
      .getAttribute('aria-describedby')
    return document.getElementById(id ?? '')?.textContent ?? ''
  }
  expect(tip('Floor area ratio')).toContain('8:1')
  expect(tip('Floor area ratio')).toContain(fixtureResult.rules[0]?.source.clause ?? 'missing')
  expect(screen.queryByRole('button', { name: 'About Road connection' })).toBeNull()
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
  render(
    <>
      <DesignPanel store={store} />
      <ChecksPanel store={store} />
    </>,
  )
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
  const statusText = () => screen.getByTestId('status-row').textContent

  it.each(issues)('has specific, human copy for %s', (issue) => {
    const store = fixtureStore()
    store.setState({ result: { id: 1, kind: 'invalid', issues: [issue] } })
    render(<StatusPanel store={store} />)
    expect(screen.getByRole('alert').textContent).toBe(issueCopy[issues.indexOf(issue)])
    expect(screen.getByRole('alert').textContent).not.toContain('—')
  })

  it('keeps every issue and an engine error in one line', () => {
    const store = fixtureStore()
    store.setState({ result: { id: 1, kind: 'invalid', issues } })
    render(<StatusPanel store={store} />)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert').textContent).toBe(issueCopy.join(' '))
    act(() => store.setState({ engineError: 'Worker unavailable' }))
    expect(screen.getByRole('alert').textContent).toBe(
      `Could not update the design. Worker unavailable ${issueCopy.join(' ')}`,
    )
  })

  it('summarises the selected design', () => {
    const store = fixtureStore()
    render(<StatusPanel store={store} />)
    expect(statusText()).toContain('Passes modeled checks')
    expect(statusText()).toContain('3 require review')
    const first = fixtureResult.designs[0]
    if (!first) throw new Error('Missing fixture design')
    act(() =>
      store.setState({
        result: {
          ...fixtureResult,
          designs: [{ ...first, checks: first.checks.map((c) => ({ ...c, status: 'fail' })) }],
        },
      }),
    )
    expect(statusText()).toContain(`${first.checks.length} calculated checks fail`)
  })

  it('shows nothing while updating, keeps the last result, and an empty state before drawing', () => {
    const store = createAppStore()
    render(<StatusPanel store={store} />)
    expect(screen.queryByTestId('status-row')).toBeNull()
    act(() => store.setState({ plot: { ring: [], roads: [] }, pending: true }))
    expect(screen.queryByText(/Updating/)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(statusText()).toBe('')
    act(() => store.setState({ result: fixtureResult, selectedDesignId: 'plot-a-condo' }))
    act(() => store.getState().beginRequest())
    expect(statusText()).toContain('Passes modeled checks')
    expect(screen.queryByText(/Updating/)).toBeNull()
  })
})

it('keeps the concepts, checks and rules on screen while the plot is invalid', () => {
  const store = createAppStore()
  const first = store.getState().beginRequest()
  act(() => store.getState().applyResult({ ...fixtureResult, id: first }))
  render(
    <>
      <ConceptsPanel store={store} />
      <ChecksPanel store={store} />
      <RulesPanel store={store} />
    </>,
  )
  const second = store.getState().beginRequest()
  act(() => store.getState().applyResult({ id: second, kind: 'invalid', issues: ['too-small'] }))
  expect(screen.getByRole('heading', { name: 'Concepts' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Checks' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Rules' })).toBeTruthy()
})

it('lays out the map and store-backed panels without em dashes', () => {
  const { plot, result, selectedDesignId } = fixtureStore().getState()
  appStore.setState({ plot, result, selectedDesignId })
  const { container } = render(<App />)
  expect(screen.getByTestId('map-area')).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Plot and building' })).toBeTruthy()
  expect(screen.getByRole('complementary', { name: 'Regulatory assessment' })).toBeTruthy()
  expect(container.textContent).not.toContain('—')
  fireEvent.click(screen.getByRole('radio', { name: 'House' }))
  expect(appStore.getState().buildingType).toBe('house')
})

const expectInOrder = (container: HTMLElement, order: HTMLElement[]) => {
  for (const element of order) expect(container.contains(element)).toBe(true)
  for (let i = 1; i < order.length; i += 1) {
    const before = order[i - 1]
    const after = order[i]
    if (!before || !after) throw new Error('Missing inspector part')
    expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }
}

it('puts the dock under the map and the assessment panel after them', () => {
  const { plot, result, selectedDesignId } = fixtureStore().getState()
  appStore.setState({ plot, result, selectedDesignId })
  render(<App />)
  const dock = screen.getByRole('region', { name: 'Plot and building' })
  const panel = screen.getByRole('complementary', { name: 'Regulatory assessment' })
  expectInOrder(document.body, [screen.getByTestId('map-area'), dock, panel])
  expectInOrder(dock, [
    screen.getByRole('heading', { name: 'Inputs' }),
    screen.getByRole('heading', { name: 'Concepts' }),
    screen.getByRole('heading', { name: 'Adjust building' }),
    screen.getByRole('heading', { name: 'Plot A condo' }),
  ])
  expectInOrder(panel, [
    screen.getByRole('tablist', { name: 'Regulatory assessment' }),
    screen.getByTestId('status-row'),
    screen.getByRole('heading', { name: 'Checks' }),
  ])
})

it('shows floors, GFA and FAR on each concept card', () => {
  render(<ConceptsPanel store={fixtureStore()} />)
  expect(screen.getByText('8 floors | 8,512.00 m² | FAR 4.26')).toBeTruthy()
})

it('lists the zone rules before a plot is drawn', () => {
  render(<RulesPanel store={createAppStore()} />)
  expect(screen.getByText('All ย.10 rules')).toBeTruthy()
})
