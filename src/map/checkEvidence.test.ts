import { expect, it } from 'vitest'
import { createAppStore } from '../state/store'
import { inputFor } from '../geometry/test-plots'
import { fixtureResult } from '../panels/fixtureResult'
import { roadEvidence, CHECK_EVIDENCE_SOURCE } from './checkEvidence'
import { attachPlotOverlays } from './plotOverlays'
import { fakeMap } from './testing/fakeMap'

function setup() {
  const store = createAppStore()
  const plot = inputFor()
  const key = plot.roads[0]?.key
  if (!key) throw new Error('Missing road')
  const source = fixtureResult.designs[0]?.checks[0]?.source
  if (!source) throw new Error('Missing source')
  const check = {
    id: 'road-access',
    label: 'Road access',
    category: 'roads' as const,
    status: 'fail' as const,
    actual: '',
    limit: '',
    margin: '',
    source,
    visual: {
      kind: 'roads' as const,
      roads: [{ key, actual: 4.5, required: 10, reason: 'width' as const }],
    },
  }
  const design = fixtureResult.designs[0]
  if (!design) throw new Error('Missing design')
  const result = {
    ...fixtureResult,
    designs: [{ ...design, checks: [check] }],
    roads: [
      {
        key,
        widthM: 4.5,
        strip: [
          { x: 0, y: 0 },
          { x: 0, y: -4.5 },
          { x: 40, y: -4.5 },
          { x: 40, y: 0 },
        ],
        centreline: [],
      },
    ],
  }
  store.setState({
    plot,
    result,
    latestRequestId: result.id,
    selectedDesignId: design.id,
    selectedCheckId: null,
  })
  return { store, plot, result, check, key }
}

it('targets actual failed roads by default and isolates the selected check', () => {
  const { store, plot, result, check, key } = setup()
  const features = roadEvidence(store.getState(), plot, result).features
  expect(features.filter((feature) => feature.properties.kind === 'area')).toHaveLength(1)
  expect(features.filter((feature) => feature.properties.kind === 'edge')).toHaveLength(1)
  expect(
    features.some((feature) => feature.properties.text === 'Entered 4.50 m | Required 10.00 m'),
  ).toBe(true)
  store.getState().selectCheck('unrelated')
  expect(roadEvidence(store.getState(), plot, result).features).toEqual(features)
  store.getState().selectCheck(check.id)
  expect(roadEvidence(store.getState(), plot, result).features.length).toBeGreaterThan(0)
  store.getState().removeRoad(key)
  expect(roadEvidence(store.getState(), plot, result).features).toEqual([])
})

it('clears stale road evidence on pending requests and invalid results', () => {
  const { store, plot, result } = setup()
  expect(roadEvidence(store.getState(), plot, result).features.length).toBeGreaterThan(0)
  const id = store.getState().beginRequest()
  expect(roadEvidence(store.getState(), plot, result).features).toEqual([])
  store.getState().applyResult({ kind: 'invalid', id, issues: ['no-road-edge'] })
  expect(roadEvidence(store.getState(), plot, result).features).toEqual([])
})

it('does not invent a missing frontage segment or strip', () => {
  const { store, plot, result, check, key } = setup()
  const next = {
    ...result,
    designs: result.designs.map((design) => ({
      ...design,
      checks: [
        {
          ...check,
          visual: {
            kind: 'roads' as const,
            roads: [{ key, actual: 8, required: 12, reason: 'frontage' as const }],
          },
        },
      ],
    })),
  }
  store.setState({ result: next })
  const features = roadEvidence(store.getState(), plot, next).features
  expect(features.filter((feature) => feature.properties.kind === 'edge')).toHaveLength(1)
  expect(features.filter((feature) => feature.properties.kind === 'area')).toHaveLength(0)
  expect(features.find((feature) => feature.properties.kind === 'label')?.properties.text).toBe(
    'Frontage 8.00 m | Required 12.00 m',
  )
})

it('drops map evidence on type changes and respects the road-layer switch', () => {
  const { store } = setup()
  const fake = fakeMap()
  const overlays = attachPlotOverlays(fake.map, store)
  const data = () => JSON.stringify(fake.data(CHECK_EVIDENCE_SOURCE))
  expect(data()).toContain('Entered 4.50 m')
  store.getState().setLayerVisible('roads', false)
  expect(fake.visibility('check-road-edge')).toBe('none')
  store.getState().setLayerVisible('roads', true)
  expect(fake.visibility('check-road-edge')).toBe('visible')
  store.getState().setBuildingType('house')
  expect(data()).not.toContain('Entered 4.50 m')
  store.getState().deletePlot()
  expect(data()).not.toContain('Entered 4.50 m')
  store.getState().undoPlot()
  expect(data()).not.toContain('Entered 4.50 m')
  overlays.detach()
})

it.each([
  { status: 'pass', highlight: true, narrowed: false },
  { status: 'warn', highlight: true, narrowed: false },
  { status: 'info', highlight: true, narrowed: false },
  { status: 'fail', highlight: false, narrowed: false },
  { status: 'fail', highlight: true, narrowed: true },
] as const)(
  'narrows road evidence only for a failed check with a highlight ($status, $highlight)',
  ({ status, highlight, narrowed }) => {
    const { store, plot, result, check } = setup()
    const next = {
      ...result,
      meshes: {
        ...result.meshes,
        checkHighlights: highlight
          ? [{ selected: { design: result.meshes.envelope, outside: result.meshes.envelope } }]
          : [],
      },
      designs: result.designs.map((design) => ({
        ...design,
        checks: [...design.checks, { ...check, id: 'selected', status, visual: undefined }],
      })),
    }
    store.setState({ result: next, selectedCheckId: 'selected' })
    const features = roadEvidence(store.getState(), plot, next).features
    expect(features.length > 0).toBe(!narrowed)
  },
)

it('shows no road evidence when every check passes', () => {
  const { store, plot, result } = setup()
  const next = {
    ...result,
    designs: result.designs.map((design) => ({
      ...design,
      checks: design.checks.map((check) => ({ ...check, status: 'pass' as const })),
    })),
  }
  store.setState({ result: next })
  expect(roadEvidence(store.getState(), plot, next).features).toEqual([])
})
