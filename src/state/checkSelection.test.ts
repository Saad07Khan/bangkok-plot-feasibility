import { expect, it } from 'vitest'
import { fixtureResult } from '../panels/fixtureResult'
import { plotFixtures } from '../fixtures/plots'
import { loadSample } from './samples'
import { createAppStore } from './store'
import { fixtureInput } from '../geometry/test-plots'

it('clears the selected failure when inputs, concept or request validity change', () => {
  const store = createAppStore()
  store.getState().setPlot(fixtureInput(0))
  const changes = [
    () => store.getState().resetDesign('low-rise'),
    () => store.getState().selectDesign('tower'),
    () => store.getState().setBuildingType('house'),
    () => store.getState().setPlot(fixtureInput(1)),
  ]
  for (const change of changes) {
    store.getState().selectCheck('height-road')
    expect(store.getState().selectedCheckId).toBe('height-road')
    change()
    expect(store.getState().selectedCheckId).toBeNull()
  }
  const id = store.getState().beginRequest()
  store.getState().selectCheck('far')
  store.getState().applyResult({ id, kind: 'invalid', issues: ['no-road-edge'] })
  expect(store.getState().selectedCheckId).toBeNull()
})

it('keeps the selected check through slider requests as it passes and fails again', () => {
  const store = createAppStore()
  store.getState().setPlot(fixtureInput(0))
  store.getState().applyResult({ ...fixtureResult, id: 0 })
  store.getState().selectCheck('far')
  for (const [floorCount, status] of [
    [30, 'fail'],
    [2, 'pass'],
    [30, 'fail'],
  ] as const) {
    store.getState().setDesignOverride('plot-a-condo', 'floorCount', floorCount)
    expect(store.getState().selectedCheckId).toBe('far')
    const id = store.getState().beginRequest()
    expect(store.getState().pending).toBe(true)
    expect(store.getState().selectedCheckId).toBe('far')
    store.getState().applyResult({
      ...fixtureResult,
      id,
      designs: fixtureResult.designs.map((design) => ({
        ...design,
        checks: design.checks.map((check) => (check.id === 'far' ? { ...check, status } : check)),
      })),
    })
    expect(store.getState().selectedCheckId).toBe('far')
  }
  const sample = plotFixtures[0]
  if (!sample) throw new Error('Missing sample')
  loadSample(store, sample, [100.6, 13.8])
  expect(store.getState().selectedCheckId).toBeNull()
})

it('clears the selected check when it is absent from the selected design in a new result', () => {
  const store = createAppStore()
  store.getState().applyResult({ ...fixtureResult, id: 0 })
  store.getState().selectCheck('far')
  const id = store.getState().beginRequest()
  store.getState().applyResult({
    ...fixtureResult,
    id,
    designs: fixtureResult.designs.map((design, index) => ({
      ...design,
      checks: index === 0 ? [] : design.checks,
    })),
  })
  expect(store.getState().selectedCheckId).toBeNull()
})
