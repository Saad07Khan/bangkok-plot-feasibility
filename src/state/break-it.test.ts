import { expect, it, vi } from 'vitest'
import { createAppStore, selectDesignOverrides } from './store'
import { edgeKey, preparePlot } from '../geometry/plot'
import { fixtureInput } from '../geometry/test-plots'
import { rematchRoads } from '../map/edges'
import type { LngLat } from '../types/geometry'
import { startEngineBridge } from '../engine/bridge'
import { run } from '../worker/engine'

it('keeps road marks through moved corners, midpoint insertion, deletion, undo and redo', () => {
  const store = createAppStore()
  const original = fixtureInput(0)
  store.getState().commitPlot(original)
  const first = original.ring[0],
    second = original.ring[1]
  if (!first || !second) throw new Error('Missing edge')
  const moved: LngLat = [first[0] - 0.00002, first[1] - 0.00001]
  const edit = (ring: readonly LngLat[]) => {
    const previous = store.getState().plot
    if (!previous) throw new Error('Missing plot')
    const next = { ring, roads: rematchRoads(previous.ring, ring, previous.roads) }
    store.getState().commitPlot(next)
    return next
  }
  const dragged = edit([moved, ...original.ring.slice(1)])
  expect(dragged.roads).toEqual([{ key: edgeKey(moved, second), widthM: 12 }])
  const midpoint: LngLat = [(moved[0] + second[0]) / 2, (moved[1] + second[1]) / 2]
  const split = edit([moved, midpoint, ...original.ring.slice(1)])
  expect(split.roads).toHaveLength(2)
  expect(preparePlot(split).issues).toEqual([])
  store.getState().undoPlot()
  expect(store.getState().plot).toEqual(dragged)
  store.getState().redoPlot()
  expect(store.getState().plot).toEqual(split)
  const merged = edit(dragged.ring)
  expect(merged.roads).toEqual(dragged.roads)
  store.getState().undoPlot()
  expect(store.getState().plot).toEqual(split)
  store.getState().redoPlot()
  expect(store.getState().plot).toEqual(merged)
  store.getState().selectRoad(merged.roads[0]?.key ?? null)
  const deleted = edit(merged.ring.slice(1))
  expect(deleted.roads).toEqual([])
  expect(store.getState().selectedRoadKey).toBeNull()
  expect(preparePlot(deleted).issues).toContain('no-road-edge')
  store.getState().undoPlot()
  expect(store.getState().plot).toEqual(merged)
  store.getState().redoPlot()
  expect(store.getState().plot).toEqual(deleted)
})

it('reruns saved overrides through road and type edits, concept switching and reset', async () => {
  const store = createAppStore()
  store.getState().commitPlot(fixtureInput(0))
  store.getState().selectDesign('low-rise')
  store.getState().setDesignOverride('low-rise', 'floorCount', 50)
  store.getState().setDesignOverride('tower', 'floorCount', 1)
  const stop = startEngineBridge(store, { run: async (request) => run(request) })
  const updated = async (id: string, count?: number) => {
    await vi.waitFor(() => {
      expect(store.getState().pending).toBe(false)
      const result = store.getState().result
      expect(result?.kind).toBe('ok')
      if (result?.kind !== 'ok') throw new Error('Expected result')
      const design = result.designs.find((design) => design.id === id)
      expect(design?.metrics.floorCount).toBe(count ?? design?.generated?.floorCount)
    })
  }
  try {
    await updated('low-rise', 50)
    const road = store.getState().plot?.roads[0]
    if (!road) throw new Error('Missing road')
    store.getState().setRoad(road.key, 8)
    await updated('low-rise', 50)
    store.getState().setBuildingType('house')
    await updated('low-rise')
    store.getState().setDesignOverride('low-rise', 'floorCount', 4)
    await updated('low-rise', 4)
    store.getState().selectDesign('tower')
    await updated('tower')
    store.getState().setDesignOverride('tower', 'floorCount', 1)
    await updated('tower', 1)
    store.getState().selectDesign('low-rise')
    await updated('low-rise', 4)
    store.getState().resetDesign('low-rise')
    await vi.waitFor(() => {
      expect(store.getState().pending).toBe(false)
      const result = store.getState().result
      if (result?.kind !== 'ok') throw new Error('Expected result')
      expect(result.designs[0]?.metrics.floorCount).toBe(result.designs[0]?.generated?.floorCount)
    })
    expect(selectDesignOverrides(store.getState(), 'low-rise')).toBeUndefined()
    expect(selectDesignOverrides(store.getState(), 'tower')).toEqual({ floorCount: 1 })
    store.getState().setBuildingType('condo')
    expect(selectDesignOverrides(store.getState(), 'low-rise')).toEqual({ floorCount: 50 })
    await updated('low-rise', 50)
  } finally {
    stop()
  }
})

it('ignores non-finite, negative, fractional floor counts and coverage outside its domain', () => {
  const store = createAppStore()
  for (const value of [NaN, Infinity, -1, 0, 1.5])
    store.getState().setDesignOverride('tower', 'floorCount', value)
  for (const value of [NaN, -1, 1.01])
    store.getState().setDesignOverride('tower', 'coverage', value)
  store.getState().setDesignOverride('tower', 'floorHeightM', 0)
  store.getState().setDesignOverride('tower', 'footprintInsetM', -1)
  expect(store.getState().overridesByConcept).toEqual({})
})
