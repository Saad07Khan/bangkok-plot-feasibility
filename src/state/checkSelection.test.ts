import { expect, it } from 'vitest'
import { createAppStore } from './store'
import { fixtureInput } from '../geometry/test-plots'

it('clears the selected failure when inputs, concept or request validity change', () => {
  const store = createAppStore()
  store.getState().setPlot(fixtureInput(0))
  const changes = [
    () => store.getState().setDesignOverride('low-rise', 'floorCount', 30),
    () => store.getState().resetDesign('low-rise'),
    () => store.getState().selectDesign('tower'),
    () => store.getState().setBuildingType('house'),
    () => store.getState().setPlot(fixtureInput(1)),
    () => store.getState().beginRequest(),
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
