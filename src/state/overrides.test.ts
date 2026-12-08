import { expect, it } from 'vitest'
import { createAppStore, selectDesignOverrides } from './store'
import { plotFixtures } from '../fixtures/plots'
import { loadSample } from './samples'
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
  expect(selectDesignOverrides(store.getState(), 'low-rise')).toBeUndefined()
  s.setBuildingType('condo')
  expect(selectDesignOverrides(store.getState(), 'low-rise')).toEqual({ floorCount: 80 })
  expect(selectDesignOverrides(store.getState(), 'tower')).toEqual({ coverage: 0 })
  s.resetDesign('low-rise')
  expect(selectDesignOverrides(store.getState(), 'low-rise')).toBeUndefined()
  expect(selectDesignOverrides(store.getState(), 'tower')).toEqual({ coverage: 0 })
})

it.each(['sample', 'same-sample', 'draw', 'delete-undo'] as const)(
  'clears every override for a new plot lifecycle: %s',
  (replacement) => {
    const store = createAppStore()
    const sample = plotFixtures[0]
    if (!sample) throw new Error('Missing sample')
    loadSample(store, sample, [100.6, 13.8])
    const original = store.getState().plot
    store.getState().setDesignOverride('low-rise', 'floorCount', 30)
    store.getState().setDesignOverride('tower', 'coverage', 0.9)
    store.getState().setBuildingType('house')
    store.getState().setDesignOverride('low-rise', 'floorCount', 2)
    store.getState().setDesignOverride('tower', 'footprintInsetM', 4)
    store.getState().selectCheck('far')
    if (replacement === 'sample') loadSample(store, sample, [100.7, 13.9])
    else if (replacement === 'same-sample') loadSample(store, sample, [100.6, 13.8])
    else if (replacement === 'draw') store.getState().commitPlot(fixtureInput(1))
    else {
      store.getState().deletePlot()
      expect(store.getState().overridesByConcept).toEqual({})
      store.getState().undoPlot()
      expect(store.getState().plot).toEqual(original)
    }
    expect(store.getState().overridesByConcept).toEqual({})
    expect(store.getState().selectedCheckId).toBeNull()
  },
)

it.each([
  'drag',
  'insert-vertex',
  'delete-vertex',
  'road-width',
  'add-road',
  'remove-road',
] as const)('keeps overrides through a current-plot %s edit and its undo/redo', (edit) => {
  const store = createAppStore()
  const original = fixtureInput(0)
  store.getState().commitPlot(original)
  store.getState().setDesignOverride('low-rise', 'floorCount', 30)
  const overrides = store.getState().overridesByConcept
  const road = original.roads[0]
  if (!road) throw new Error('Missing road')
  if (edit === 'road-width') {
    store.getState().setRoad(road.key, 8)
    store.getState().setRoad(road.key, 6)
  } else if (edit === 'add-road') store.getState().setRoad('another-edge', 12)
  else if (edit === 'remove-road') store.getState().removeRoad(road.key)
  else {
    const first = original.ring[0]
    if (!first) throw new Error('Missing corner')
    const ring =
      edit === 'drag'
        ? original.ring.map(([lng, lat], index) =>
            index === 0 ? ([lng + 0.00001, lat] as const) : ([lng, lat] as const),
          )
        : edit === 'insert-vertex'
          ? [first, [first[0] + 0.00001, first[1]] as const, ...original.ring.slice(1)]
          : original.ring.slice(1)
    store.getState().setRing(ring)
    store.getState().commitPlot(store.getState().plot, original)
  }
  expect(store.getState().overridesByConcept).toBe(overrides)
  store.getState().undoPlot()
  expect(store.getState().plot).toEqual(original)
  expect(store.getState().overridesByConcept).toBe(overrides)
  store.getState().redoPlot()
  expect(store.getState().overridesByConcept).toBe(overrides)
})
