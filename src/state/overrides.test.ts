import { expect, it } from 'vitest'
import { createAppStore } from './store'
import { fixtureInput } from '../geometry/test-plots'

it('keeps overrides per concept through roads, type switches and history; reset clears only one', () => {
  const store = createAppStore()
  const s = store.getState()
  s.commitPlot(fixtureInput(0))
  s.setDesignOverride('low-rise', 'floorCount', 80)
  s.setDesignOverride('tower', 'coverage', 0)
  s.selectDesign('tower')
  s.setBuildingType('house')
  const road = store.getState().plot?.roads[0]
  if (!road) throw new Error('Missing road')
  s.setRoad(road.key, 8)
  s.undoPlot()
  s.redoPlot()
  expect(store.getState().overridesByConcept).toEqual({
    'low-rise': { floorCount: 80 },
    tower: { coverage: 0 },
  })
  s.resetDesign('low-rise')
  expect(store.getState().overridesByConcept).toEqual({ tower: { coverage: 0 } })
})
