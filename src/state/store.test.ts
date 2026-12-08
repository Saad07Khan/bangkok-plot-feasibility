import { describe, expect, it } from 'vitest'
import type { EngineOk, EngineResult } from '../types/engine'
import type { Design } from '../types/results'
import { createAppStore, selectSelectedDesign, selectShownResult } from './store'

const plot = {
  ring: [
    [100.56, 13.73],
    [100.5604, 13.73],
    [100.5604, 13.7304],
  ] as const,
  roads: [],
}

function design(id: string): Design {
  return {
    id,
    name: id,
    concept: 'tower',
    fits: true,
    note: null,
    floors: [],
    violations: [],
    metrics: {
      plotAreaM2: 0,
      footprintM2: 0,
      gfaM2: 0,
      far: 0,
      openSpaceM2: 0,
      osr: 0,
      coverage: 0,
      heightM: 0,
      floorCount: 0,
    },
    checks: [],
    buildingClass: { highRise: false, large: false, extraLarge: false },
  }
}

function ok(id: number, designs: Design[]): EngineOk {
  const empty = {
    positions: new Float32Array(),
    indices: new Uint32Array(),
    edges: new Float32Array(),
  }
  return {
    id,
    kind: 'ok',
    setbacks: { band: [], labels: [] },
    roads: [],
    notEvaluated: [],
    origin: [100.56, 13.73],
    plotAreaM2: 0,
    envelope: [],
    rules: [],
    designs,
    meshes: {
      envelope: empty,
      designs: designs.map(() => empty),
      outside: designs.map(() => empty),
      heightPlane: empty,
    },
  }
}

describe('app store', () => {
  it('shows every layer at first and toggles one without touching the others', () => {
    const store = createAppStore()
    expect(store.getState().layers).toEqual({
      envelope: true,
      design: true,
      heightPlane: true,
      roads: true,
      setbacks: true,
      labels: true,
      context: true,
      zone: true,
    })
    const plot = store.getState().plot
    store.getState().setLayerVisible('envelope', false)
    expect(store.getState().layers.envelope).toBe(false)
    expect(store.getState().layers.design).toBe(true)
    expect(store.getState().plot).toBe(plot)
    store.getState().setLayerVisible('envelope', true)
    expect(store.getState().layers.envelope).toBe(true)
  })

  it('starts empty, as a condo', () => {
    const s = createAppStore().getState()
    expect(s.plot).toBeNull()
    expect(s.buildingType).toBe('condo')
    expect(s.result).toBeNull()
    expect(s.pending).toBe(false)
  })

  it('sets, updates and removes road edges by key', () => {
    const store = createAppStore()
    store.getState().setPlot(plot)
    store.getState().setRoad('e1', 12)
    store.getState().setRoad('e1', 8)
    store.getState().setRoad('e2', 20)
    expect(store.getState().plot?.roads).toEqual([
      { key: 'e1', widthM: 8 },
      { key: 'e2', widthM: 20 },
    ])
    store.getState().removeRoad('e1')
    expect(store.getState().plot?.roads).toEqual([{ key: 'e2', widthM: 20 }])
  })

  it('ignores road changes when there is no plot', () => {
    const store = createAppStore()
    store.getState().setRoad('e1', 12)
    expect(store.getState().plot).toBeNull()
  })

  it('keeps road picks when the ring changes', () => {
    const store = createAppStore()
    store.getState().setPlot(plot)
    store.getState().setRoad('e1', 12)
    store.getState().setRing(plot.ring)
    expect(store.getState().plot?.roads).toEqual([{ key: 'e1', widthM: 12 }])
  })

  it('applies only the latest request result', () => {
    const store = createAppStore()
    const first = store.getState().beginRequest()
    const second = store.getState().beginRequest()
    expect(store.getState().pending).toBe(true)
    store.getState().applyResult(ok(first, [design('old')]))
    expect(store.getState().result).toBeNull()
    expect(store.getState().pending).toBe(true)
    store.getState().applyResult(ok(second, [design('new')]))
    expect(store.getState().result?.id).toBe(second)
    expect(store.getState().pending).toBe(false)
  })

  it('records an engine error only for the latest request, and clears it on success', () => {
    const store = createAppStore()
    const first = store.getState().beginRequest()
    const second = store.getState().beginRequest()
    store.getState().failRequest(first, 'stale')
    expect(store.getState().engineError).toBeNull()
    store.getState().failRequest(second, 'Engine failed')
    expect(store.getState().engineError).toBe('Engine failed')
    expect(store.getState().pending).toBe(false)
    const third = store.getState().beginRequest()
    store.getState().applyResult(ok(third, []))
    expect(store.getState().engineError).toBeNull()
  })

  it('selects the first design when the selected one is gone', () => {
    const store = createAppStore()
    store.getState().selectDesign('missing')
    const id = store.getState().beginRequest()
    store.getState().applyResult(ok(id, [design('a'), design('b')]))
    expect(store.getState().selectedDesignId).toBe('a')
    store.getState().selectDesign('b')
    const next = store.getState().beginRequest()
    store.getState().applyResult(ok(next, [design('a'), design('b')]))
    expect(store.getState().selectedDesignId).toBe('b')
  })

  it('keeps the selection when a result is invalid', () => {
    const store = createAppStore()
    store.getState().selectDesign('b')
    const id = store.getState().beginRequest()
    const invalid: EngineResult = { id, kind: 'invalid', issues: ['too-small'] }
    store.getState().applyResult(invalid)
    expect(store.getState().selectedDesignId).toBe('b')
    expect(selectSelectedDesign(store.getState())).toBeNull()
  })

  it('keeps showing the last valid result while the plot is invalid, until the plot is cleared', () => {
    const store = createAppStore()
    const first = store.getState().beginRequest()
    const valid = ok(first, [design('a')])
    store.getState().applyResult(valid)
    const second = store.getState().beginRequest()
    store.getState().applyResult({ id: second, kind: 'invalid', issues: ['self-intersecting'] })
    expect(store.getState().result?.kind).toBe('invalid')
    expect(selectShownResult(store.getState())).toBe(valid)
    expect(selectSelectedDesign(store.getState())?.id).toBe('a')
    store.getState().clearResult()
    expect(selectShownResult(store.getState())).toBeNull()
    expect(selectSelectedDesign(store.getState())).toBeNull()
  })

  it('returns the same design object on repeated selection', () => {
    const store = createAppStore()
    const id = store.getState().beginRequest()
    store.getState().applyResult(ok(id, [design('a')]))
    const s = store.getState()
    expect(selectSelectedDesign(s)).toBe(selectSelectedDesign(s))
    expect(selectSelectedDesign(s)?.id).toBe('a')
  })
  it('tracks the selected road edge and clears it when that road is removed', () => {
    const store = createAppStore()
    store.getState().setPlot(plot)
    store.getState().setRoad('e1', 12)
    store.getState().setRoad('e2', 20)
    store.getState().selectRoad('e2')
    expect(store.getState().selectedRoadKey).toBe('e2')
    store.getState().removeRoad('e1')
    expect(store.getState().selectedRoadKey).toBe('e2')
    store.getState().removeRoad('e2')
    expect(store.getState().selectedRoadKey).toBeNull()
  })

  it('clears the result and drops in-flight results when the plot is cleared', () => {
    const store = createAppStore()
    const first = store.getState().beginRequest()
    store.getState().applyResult(ok(first, [design('a')]))
    const inFlight = store.getState().beginRequest()
    store.getState().clearResult()
    expect(store.getState().result).toBeNull()
    expect(store.getState().pending).toBe(false)
    store.getState().applyResult(ok(inFlight, [design('b')]))
    expect(store.getState().result).toBeNull()
  })
})
