import { edgeKey } from '../geometry/plot'
import { inputFor } from '../geometry/test-plots'
import { createAppStore } from '../state/store'
import { attachEdgePicking, DEFAULT_ROAD_WIDTH_M } from './edgePicking'
import { fakeMap } from './testing/fakeMap'

const rect = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]
// At 10 px per metre the first edge runs from (0, 0) to (400, 0) on screen.
const onFirstEdge = { point: { x: 200, y: 3 }, originalEvent: { buttons: 0 } }

function setup(canPick = () => true) {
  const store = createAppStore()
  const plot = { ...inputFor(rect), roads: [] }
  store.getState().commitPlot(plot)
  const fake = fakeMap()
  const onHover = vi.fn()
  const onPick = vi.fn()
  const picking = attachEdgePicking(fake.map, store, { canPick, onHover, onPick })
  const key = inputFor(rect).roads[0]?.key
  return { store, fake, onHover, onPick, picking, key }
}

describe('edge picking on the map', () => {
  it('highlights the hovered edge with a pointer cursor and clears it off the edge', () => {
    const { fake, onHover, key } = setup()
    fake.fire('mousemove', onFirstEdge)
    expect(onHover).toHaveBeenLastCalledWith(key)
    expect(fake.canvas.style.cursor).toBe('pointer')
    fake.fire('mousemove', { point: { x: 200, y: 200 }, originalEvent: { buttons: 0 } })
    expect(onHover).toHaveBeenLastCalledWith(null)
    expect(fake.canvas.style.cursor).toBe('')
  })

  it('keeps the pointer over an edge when the drawing resets the cursor on the same move', () => {
    const { fake } = setup()
    fake.fire('mousemove', onFirstEdge)
    fake.canvas.style.cursor = 'crosshair'
    fake.fire('mousemove', { ...onFirstEdge, point: { x: 210, y: 3 } })
    expect(fake.canvas.style.cursor).toBe('pointer')
  })

  it('does not hover while a button is held, so a corner drag shows no edge highlight', () => {
    const { fake, onHover } = setup()
    fake.fire('mousemove', { ...onFirstEdge, originalEvent: { buttons: 1 } })
    expect(onHover).not.toHaveBeenCalledWith(expect.any(String))
  })

  it('marks a clicked edge as a road with the default width and selects it', () => {
    const { store, fake, onPick, key } = setup()
    fake.fire('mousedown', onFirstEdge)
    fake.fire('click', onFirstEdge)
    expect(store.getState().plot?.roads).toEqual([{ key, widthM: DEFAULT_ROAD_WIDTH_M }])
    expect(store.getState().selectedRoadKey).toBe(key)
    expect(onPick).toHaveBeenCalledWith(key)
  })

  it('selects an existing road without changing its width', () => {
    const { store, fake, key } = setup()
    if (!key) throw new Error('Missing key')
    store.getState().setRoad(key, 18)
    store.getState().selectRoad(null)
    fake.fire('touchstart', onFirstEdge)
    fake.fire('click', onFirstEdge)
    expect(store.getState().plot?.roads).toEqual([{ key, widthM: 18 }])
    expect(store.getState().selectedRoadKey).toBe(key)
  })

  it('selects the road already on another piece of the same straight edge', () => {
    const { store, fake } = setup()
    const plot = store.getState().plot
    const [a, b, ...rest] = plot?.ring ?? []
    if (!a || !b) throw new Error('Missing edge')
    const middle: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.00000004]
    const firstHalf = edgeKey(a, middle)
    store
      .getState()
      .commitPlot({ ring: [a, middle, b, ...rest], roads: [{ key: firstHalf, widthM: 30 }] })
    store.getState().selectRoad(null)
    const onSecondHalf = { point: { x: 300, y: 3 }, originalEvent: { buttons: 0 } }
    fake.fire('mousedown', onSecondHalf)
    fake.fire('click', onSecondHalf)
    expect(store.getState().plot?.roads).toEqual([{ key: firstHalf, widthM: 30 }])
    expect(store.getState().selectedRoadKey).toBe(firstHalf)
  })

  it('leaves a click that inserted or moved a corner to the handle', () => {
    const { store, fake, onPick } = setup()
    fake.fire('mousedown', onFirstEdge)
    const ring = store.getState().plot?.ring ?? []
    const [a, b] = ring
    if (!a || !b) throw new Error('Missing edge')
    const midpoint: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    store.getState().setPlot({ ring: [a, midpoint, ...ring.slice(1)], roads: [] })
    fake.fire('click', onFirstEdge)
    expect(store.getState().plot?.roads).toEqual([])
    expect(onPick).not.toHaveBeenCalled()
    const offMidpoint = { ...onFirstEdge, point: { x: 100, y: 3 } }
    fake.fire('mousedown', offMidpoint)
    fake.fire('click', offMidpoint)
    expect(onPick).toHaveBeenCalledOnce()
  })

  it('ignores the map outside select mode and clears the highlight', () => {
    let selecting = true
    const { store, fake, picking, onHover } = setup(() => selecting)
    fake.fire('mousemove', onFirstEdge)
    selecting = false
    picking.clearHover()
    expect(onHover).toHaveBeenLastCalledWith(null)
    fake.fire('mousemove', onFirstEdge)
    fake.fire('click', onFirstEdge)
    expect(onHover).toHaveBeenLastCalledWith(null)
    expect(store.getState().plot?.roads).toEqual([])
  })

  it('clears the highlight when the plot is deleted', () => {
    const { store, fake, onHover } = setup()
    fake.fire('mousemove', onFirstEdge)
    store.getState().deletePlot()
    expect(onHover).toHaveBeenLastCalledWith(null)
  })

  it('removes its listeners', () => {
    const { fake, picking } = setup()
    picking.detach()
    expect(fake.listenerCount()).toBe(0)
  })
})
