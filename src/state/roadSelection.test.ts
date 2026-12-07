import { expect, it } from 'vitest'
import { createAppStore } from './store'
import { inputFor } from '../geometry/test-plots'
import { edgeKey } from '../geometry/plot'
import { rematchRoads } from '../map/edges'
import type { LngLat } from '../types/geometry'

it('keeps one selected road through removal, history, samples and new plots', () => {
  const store = createAppStore()
  const state = () => store.getState()
  const plot = inputFor()
  const [a, b, c] = plot.ring
  if (!a || !b || !c) throw new Error('Missing corners')
  const second = { key: edgeKey(b, c), widthM: 20 }
  state().commitPlot({ ...plot, roads: [...plot.roads, second] })
  expect(state().selectedRoadKey).toBe(plot.roads[0]?.key)
  state().selectRoad(second.key)
  state().removeRoad(second.key)
  expect(state().selectedRoadKey).toBe(plot.roads[0]?.key)
  state().undoPlot()
  expect(state().selectedRoadKey).toBe(plot.roads[0]?.key)
  state().selectRoad(second.key)
  state().redoPlot()
  expect(state().selectedRoadKey).toBe(plot.roads[0]?.key)
  state().commitPlot({ ...plot, roads: [] })
  expect(state().selectedRoadKey).toBeNull()
})

it('rematches the selected road through moving, splitting and merging its endpoints', () => {
  const store = createAppStore()
  const state = () => store.getState()
  const plot = inputFor()
  const [a, b, c] = plot.ring
  if (!a || !b || !c) throw new Error('Missing corners')
  const second = { key: edgeKey(b, c), widthM: 20 }
  state().commitPlot({ ...plot, roads: [...plot.roads, second] })
  state().selectRoad(second.key)
  const edit = (ring: readonly LngLat[]) => {
    const previous = state().plot
    if (!previous) throw new Error('Missing plot')
    state().setPlot({ ring, roads: rematchRoads(previous.ring, ring, previous.roads) })
  }
  const moved: LngLat = [b[0] + 0.0001, b[1]]
  edit([a, moved, ...plot.ring.slice(2)])
  expect(state().selectedRoadKey).toBe(edgeKey(moved, c))
  const midpoint: LngLat = [(moved[0] + c[0]) / 2, (moved[1] + c[1]) / 2]
  edit([a, moved, midpoint, ...plot.ring.slice(2)])
  expect(state().selectedRoadKey).toBe(edgeKey(moved, midpoint))
  edit([a, moved, ...plot.ring.slice(2)])
  expect(state().selectedRoadKey).toBe(edgeKey(moved, c))
})
