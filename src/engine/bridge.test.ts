import { describe, expect, it } from 'vitest'
import { createAppStore } from '../state/store'
import type { EngineRequest, EngineResult } from '../types/engine'
import type { LngLat } from '../types/geometry'
import { startEngineBridge } from './bridge'

type Call = { request: EngineRequest; resolve(): void; reject(error: Error): void }

function fakeEngine() {
  const calls: Call[] = []
  let inFlight = 0
  let maxInFlight = 0
  const api = {
    run(request: EngineRequest): Promise<EngineResult> {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      return new Promise((resolve, reject) => {
        calls.push({
          request,
          resolve: () => {
            inFlight -= 1
            resolve({ id: request.id, kind: 'invalid', issues: [] })
          },
          reject: (error) => {
            inFlight -= 1
            reject(error)
          },
        })
      })
    },
  }
  return { api, calls, maxInFlight: () => maxInFlight }
}

const ring = (n: number): readonly LngLat[] => [
  [100.56, 13.73],
  [100.5604 + n * 1e-6, 13.73],
  [100.5604, 13.7304],
]

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('engine bridge', () => {
  it('runs the engine when a plot is set and applies the result', async () => {
    const store = createAppStore()
    const engine = fakeEngine()
    startEngineBridge(store, engine.api)
    store.getState().setPlot({ ring: ring(0), roads: [] })
    expect(engine.calls).toHaveLength(1)
    expect(engine.calls[0]?.request.buildingType).toBe('condo')
    engine.calls[0]?.resolve()
    await settle()
    expect(store.getState().result?.id).toBe(engine.calls[0]?.request.id)
    expect(store.getState().pending).toBe(false)
  })

  it('keeps one call in flight and ends on the latest of 20 rapid edits', async () => {
    const store = createAppStore()
    const engine = fakeEngine()
    startEngineBridge(store, engine.api)
    for (let n = 0; n < 20; n += 1) store.getState().setPlot({ ring: ring(n), roads: [] })
    const applied: number[] = []
    store.subscribe((s, prev) => {
      if (s.result && s.result !== prev.result) applied.push(s.result.id)
    })
    while (engine.calls.some((c) => c.request.id === store.getState().latestRequestId) === false)
      await settle()
    for (let i = 0; i < engine.calls.length; i += 1) {
      engine.calls[i]?.resolve()
      await settle()
    }
    expect(engine.maxInFlight()).toBe(1)
    expect(engine.calls.at(-1)?.request.plot.ring).toEqual(ring(19))
    expect(store.getState().result?.id).toBe(engine.calls.at(-1)?.request.id)
    expect(applied).toEqual([...applied].sort((a, b) => a - b))
  })

  it('reruns when the building type changes', () => {
    const store = createAppStore()
    const engine = fakeEngine()
    startEngineBridge(store, engine.api)
    store.getState().setPlot({ ring: ring(0), roads: [] })
    engine.calls[0]?.resolve()
    return settle().then(() => {
      store.getState().setBuildingType('house')
      expect(engine.calls.at(-1)?.request.buildingType).toBe('house')
    })
  })

  it('clears the result when the plot is removed, and drops the in-flight answer', async () => {
    const store = createAppStore()
    const engine = fakeEngine()
    startEngineBridge(store, engine.api)
    store.getState().setPlot({ ring: ring(0), roads: [] })
    store.getState().setPlot(null)
    engine.calls[0]?.resolve()
    await settle()
    expect(store.getState().result).toBeNull()
    expect(store.getState().pending).toBe(false)
    expect(engine.calls).toHaveLength(1)
  })

  it('surfaces an engine failure in plain words', async () => {
    const store = createAppStore()
    const engine = fakeEngine()
    startEngineBridge(store, engine.api)
    store.getState().setPlot({ ring: ring(0), roads: [] })
    engine.calls[0]?.reject(new Error('boom'))
    await settle()
    expect(store.getState().engineError).toMatch(/engine/i)
    expect(store.getState().pending).toBe(false)
  })

  it('stops listening after stop', () => {
    const store = createAppStore()
    const engine = fakeEngine()
    const stop = startEngineBridge(store, engine.api)
    stop()
    store.getState().setPlot({ ring: ring(0), roads: [] })
    expect(engine.calls).toHaveLength(0)
  })
})

it('keeps type overrides separate during queued controls and restores them on switching back', async () => {
  const store = createAppStore()
  const engine = fakeEngine()
  store.getState().selectDesign('low-rise')
  const stop = startEngineBridge(store, engine.api)
  store.getState().setPlot({ ring: ring(0), roads: [] })
  for (let floorCount = 1; floorCount <= 30; floorCount++)
    store.getState().setDesignOverride('low-rise', 'floorCount', floorCount)
  store.getState().setBuildingType('house')
  engine.calls[0]?.resolve()
  await settle()
  expect(store.getState().result).toBeNull()
  expect(engine.calls.at(-1)?.request).toMatchObject({
    buildingType: 'house',
    selectedDesignId: 'low-rise',
    overrides: undefined,
  })
  store.getState().setDesignOverride('low-rise', 'floorCount', 2)
  store.getState().setBuildingType('condo')
  engine.calls.at(-1)?.resolve()
  await settle()
  expect(store.getState().result).toBeNull()
  expect(engine.calls.at(-1)?.request).toMatchObject({
    buildingType: 'condo',
    overrides: { floorCount: 30 },
  })
  engine.calls.at(-1)?.resolve()
  await settle()
  store.getState().setBuildingType('house')
  expect(engine.calls.at(-1)?.request).toMatchObject({
    buildingType: 'house',
    overrides: { floorCount: 2 },
  })
  engine.calls.at(-1)?.resolve()
  await settle()
  expect(store.getState().result?.id).toBe(engine.calls.at(-1)?.request.id)
  stop()
})

it('drops an obsolete worker error and recovers on the queued request', async () => {
  const store = createAppStore()
  const engine = fakeEngine()
  const stop = startEngineBridge(store, engine.api)
  store.getState().setPlot({ ring: ring(0), roads: [] })
  store.getState().setBuildingType('house')
  engine.calls[0]?.reject(new Error('Old request failed'))
  await settle()
  expect(store.getState().engineError).toBeNull()
  expect(engine.calls).toHaveLength(2)
  engine.calls[1]?.resolve()
  await settle()
  expect(store.getState().engineError).toBeNull()
  expect(store.getState().pending).toBe(false)
  expect(store.getState().result?.id).toBe(engine.calls[1]?.request.id)
  stop()
})
