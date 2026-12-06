import { describe, expect, it } from 'vitest'
import { createAppStore, PLOT_HISTORY_LIMIT } from './store'
import type { PlotInput } from '../types/plot'

const plot: PlotInput = {
  ring: [
    [100, 13],
    [100.001, 13],
    [100, 13.001],
  ],
  roads: [],
}

describe('plot history', () => {
  it('restores replaced plots with roads, deletes, and branches after undo', () => {
    const store = createAppStore()
    const s = () => store.getState()
    s().commitPlot(plot)
    s().setRoad('road', 12)
    const old = s().plot
    s().commitPlot({
      ...plot,
      ring: [
        [101, 13],
        [101.001, 13],
        [101, 13.001],
      ],
    })
    s().undoPlot()
    expect(s().plot).toEqual(old)
    s().redoPlot()
    s().deletePlot()
    expect(s().plot).toBeNull()
    s().undoPlot()
    expect(s().plot).not.toBeNull()
    s().commitPlot(plot)
    expect(s().futurePlots).toEqual([])
  })

  it('coalesces only consecutive width changes to the same road', () => {
    const store = createAppStore()
    const s = () => store.getState()
    s().commitPlot(plot)
    s().setRoad('a', 12)
    s().setRoad('a', 8)
    s().setRoad('a', 6)
    s().undoPlot()
    expect(s().plot?.roads).toEqual([{ key: 'a', widthM: 12 }])
    s().undoPlot()
    expect(s().plot?.roads).toEqual([])
    s().undoPlot()
    expect(s().plot).toBeNull()
    s().undoPlot()
    expect(s().plot).toBeNull()
    s().redoPlot()
    expect(s().plot).toEqual(plot)
  })

  it('groups live drag updates into one final entry and excludes building type', () => {
    const store = createAppStore()
    const s = () => store.getState()
    s().commitPlot(plot)
    const before = s().plot
    const moved: PlotInput = {
      ...plot,
      ring: [
        [100.0001, 13],
        [100.001, 13],
        [100, 13.001],
      ],
    }
    s().setPlot(moved)
    s().setPlot({
      ...moved,
      ring: [
        [100.0002, 13],
        [100.001, 13],
        [100, 13.001],
      ],
    })
    s().commitPlot(s().plot, before)
    expect(s().pastPlots).toHaveLength(2)
    s().setBuildingType('house')
    s().undoPlot()
    expect(s().plot).toEqual(plot)
    expect(s().buildingType).toBe('house')
  })

  it('caps history, ignores no-ops, clears stale selections, and keeps surviving selections', () => {
    const store = createAppStore()
    const s = () => store.getState()
    s().undoPlot()
    s().redoPlot()
    s().commitPlot(plot)
    s().commitPlot(plot)
    expect(s().pastPlots).toHaveLength(1)
    s().setRoad('a', 12)
    s().selectRoad('a')
    s().setRoad('a', 8)
    s().undoPlot()
    expect(s().selectedRoadKey).toBe('a')
    s().deletePlot()
    expect(s().selectedRoadKey).toBeNull()
    for (let i = 0; i < PLOT_HISTORY_LIMIT + 10; i++)
      s().commitPlot({
        ...plot,
        ring: [
          [i, 0],
          [i, 1],
          [i + 1, 0],
        ],
      })
    expect(s().pastPlots).toHaveLength(PLOT_HISTORY_LIMIT)
  })
})
