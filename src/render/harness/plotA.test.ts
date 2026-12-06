import { plotFixtures } from '../../fixtures/plots'
import type { MeshBuffers } from '../../types/results'
import { plotAResult } from './plotA'

const fixture = plotFixtures.find((p) => p.id === 'A')
const expected = (id: string) => fixture?.expected.find((e) => e.id === id)?.value

function expectWellFormed(buffers: MeshBuffers): void {
  expect(buffers.positions.length % 3).toBe(0)
  expect(buffers.indices.length % 3).toBe(0)
  expect(buffers.edges.length % 6).toBe(0)
  const vertices = buffers.positions.length / 3
  expect(Math.max(...buffers.indices)).toBeLessThan(vertices)
}

describe('plotAResult', () => {
  const result = plotAResult()
  const design = result.designs[0]

  it('sits at plot A origin', () => {
    expect(result.origin).toEqual(fixture?.origin)
    expect(result.plotAreaM2).toBe(fixture?.areaM2)
  })

  it('starts the envelope at the hand-worked ground area', () => {
    expect(result.envelope[0]?.areaM2).toBeCloseTo(expected('ground-envelope-area') ?? NaN, 2)
  })

  it('keeps the design under the FAR cap with floors that add up', () => {
    const gfa = design?.floors.reduce((sum, f) => sum + f.areaM2, 0) ?? 0
    expect(gfa).toBeLessThanOrEqual(expected('far-cap-gfa') ?? 0)
    expect(design?.metrics.gfaM2).toBeCloseTo(gfa, 2)
    expect(design?.metrics.floorCount).toBe(design?.floors.length)
  })

  it('has well-formed mesh buffers for the envelope and the design', () => {
    expectWellFormed(result.meshes.envelope)
    expect(result.meshes.designs).toHaveLength(1)
    for (const buffers of result.meshes.designs) expectWellFormed(buffers)
  })
})
