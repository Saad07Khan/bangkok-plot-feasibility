import { describe, expect, it } from 'vitest'
import { expose, wrap } from 'comlink'
import type { EngineApi, EngineResult } from '../types/engine'
import { fixtureInput } from '../geometry/test-plots'
import { runTransferred } from './transfer'

describe('transferable worker boundary', () => {
  it('exposes run and transfers every mesh buffer over a message port', async () => {
    const { port1, port2 } = new MessageChannel()
    try {
      const sent: EngineResult[] = []
      expose(
        {
          run(request: Parameters<typeof runTransferred>[0]) {
            const result = runTransferred(request)
            sent.push(result)
            return result
          },
        },
        port1,
      )
      const api = wrap<EngineApi>(port2)
      const result = await api.run({
        id: 11,
        plot: fixtureInput(0),
        buildingType: 'condo',
        selectedDesignId: 'low-rise',
        overrides: { floorCount: 1, floorHeightM: 40, coverage: 1 },
      })
      expect(result.kind).toBe('ok')
      const original = sent[0]
      if (original?.kind === 'ok')
        for (const mesh of [
          original.meshes.envelope,
          ...original.meshes.designs,
          ...original.meshes.outside,
          original.meshes.heightPlane,
        ]) {
          expect(mesh.positions.byteLength).toBe(0)
          expect(mesh.indices.byteLength).toBe(0)
          expect(mesh.edges.byteLength).toBe(0)
        }
      else throw new Error('No transferred result captured')
      if (result.kind === 'ok')
        for (const mesh of [
          result.meshes.envelope,
          ...result.meshes.designs,
          result.meshes.heightPlane,
        ]) {
          expect(mesh.positions).toBeInstanceOf(Float32Array)
          expect(mesh.positions.byteLength).toBeGreaterThan(0)
          expect(mesh.indices.byteLength).toBeGreaterThan(0)
          if (mesh !== result.meshes.heightPlane) expect(mesh.edges.byteLength).toBeGreaterThan(0)
        }
      if (result.kind === 'ok')
        expect(result.meshes.outside[0]?.positions.byteLength).toBeGreaterThan(0)
      expect(
        await api.run({ id: 12, plot: { ring: [], roads: [] }, buildingType: 'condo' }),
      ).toMatchObject({ id: 12, kind: 'invalid' })
    } finally {
      port1.close()
      port2.close()
    }
  })
})
