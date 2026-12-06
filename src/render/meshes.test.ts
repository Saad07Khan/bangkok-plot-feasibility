import { Vector3, type BufferGeometry } from 'three'
import type { MeshBuffers } from '../types/results'
import { createMaterials, RENDER_ORDER } from './materials'
import {
  createRoleMesh,
  disposeRoleMesh,
  EMPTY_BUFFERS,
  grownCapacity,
  MIN_CAPACITY,
  updateRoleMesh,
} from './meshes'

// n separate unit triangles, each with its three edges.
function triangles(n: number): MeshBuffers {
  const positions = new Float32Array(n * 9)
  const indices = new Uint32Array(n * 3)
  const edges = new Float32Array(n * 18)
  for (let t = 0; t < n; t++) {
    positions.set([t, 0, 0, t + 1, 0, 0, t, 1, 0], t * 9)
    indices.set([t * 3, t * 3 + 1, t * 3 + 2], t * 3)
    edges.set([t, 0, 0, t + 1, 0, 0, t + 1, 0, 0, t, 1, 0, t, 1, 0, t, 0, 0], t * 18)
  }
  return { positions, indices, edges }
}

function onDispose(geometry: BufferGeometry, log: BufferGeometry[]): void {
  geometry.addEventListener('dispose', (e) => log.push(e.target))
}

describe('grownCapacity', () => {
  it('keeps the capacity while the data fits', () => {
    expect(grownCapacity(MIN_CAPACITY, 10)).toBe(MIN_CAPACITY)
    expect(grownCapacity(4096, 4096)).toBe(4096)
  })

  it('doubles until the data fits', () => {
    expect(grownCapacity(MIN_CAPACITY, MIN_CAPACITY + 1)).toBe(MIN_CAPACITY * 2)
    expect(grownCapacity(MIN_CAPACITY, MIN_CAPACITY * 5)).toBe(MIN_CAPACITY * 8)
  })

  it('never goes below the minimum', () => {
    expect(grownCapacity(0, 0)).toBe(MIN_CAPACITY)
  })
})

describe('role mesh', () => {
  const materials = createMaterials()
  const make = () => createRoleMesh(materials, 'designFill', 'designEdges')

  it('uses the role materials and render order', () => {
    const mesh = make()
    expect(mesh.fill.material).toBe(materials.designFill)
    expect(mesh.edges.material).toBe(materials.designEdges)
    expect(mesh.fill.renderOrder).toBe(RENDER_ORDER.designFill)
    expect(mesh.edges.renderOrder).toBe(RENDER_ORDER.designEdges)
    expect(mesh.object.children).toEqual([mesh.fill, mesh.edges])
  })

  it('draws only the data written, not the whole capacity', () => {
    const mesh = make()
    updateRoleMesh(mesh, triangles(2))
    expect(mesh.fill.geometry.drawRange).toEqual({ start: 0, count: 6 })
    expect(mesh.edges.geometry.drawRange).toEqual({ start: 0, count: 12 })
    const position = mesh.fill.geometry.getAttribute('position')
    expect(position.array.length).toBe(MIN_CAPACITY * 3)
    expect(Array.from(position.array.slice(0, 9))).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0])
  })

  it('updates in place while the data fits, flagging the upload and the bounds', () => {
    const mesh = make()
    updateRoleMesh(mesh, triangles(1))
    const fillGeometry = mesh.fill.geometry
    const position = fillGeometry.getAttribute('position')
    const version = position.version
    const disposed: BufferGeometry[] = []
    onDispose(fillGeometry, disposed)

    updateRoleMesh(mesh, triangles(3))

    expect(mesh.fill.geometry).toBe(fillGeometry)
    expect(fillGeometry.getAttribute('position')).toBe(position)
    expect(position.version).toBeGreaterThan(version)
    expect(fillGeometry.index?.version).toBeGreaterThan(0)
    expect(disposed).toHaveLength(0)
    const sphere = fillGeometry.boundingSphere
    expect(sphere?.containsPoint(new Vector3(3, 0, 0))).toBe(true)
  })

  it('grows by doubling and disposes the replaced geometry', () => {
    const mesh = make()
    updateRoleMesh(mesh, triangles(1))
    const oldFill = mesh.fill.geometry
    const oldEdges = mesh.edges.geometry
    const disposed: BufferGeometry[] = []
    onDispose(oldFill, disposed)
    onDispose(oldEdges, disposed)

    const big = triangles(MIN_CAPACITY)
    updateRoleMesh(mesh, big)

    expect(disposed).toEqual([oldFill, oldEdges])
    expect(mesh.fill.geometry).not.toBe(oldFill)
    expect(mesh.fill.geometry.getAttribute('position').array.length).toBe(MIN_CAPACITY * 4 * 3)
    expect(mesh.fill.geometry.index?.array.length).toBe(MIN_CAPACITY * 4)
    expect(mesh.edges.geometry.getAttribute('position').array.length).toBe(MIN_CAPACITY * 8 * 3)
    expect(mesh.fill.geometry.drawRange.count).toBe(MIN_CAPACITY * 3)
    expect(mesh.edges.geometry.drawRange.count).toBe(MIN_CAPACITY * 6)
    expect(mesh.fill.geometry.getAttribute('position').getX(big.positions.length / 3 - 2)).toBe(
      MIN_CAPACITY,
    )
  })

  it('draws nothing for empty buffers', () => {
    const mesh = make()
    updateRoleMesh(mesh, triangles(2))
    updateRoleMesh(mesh, EMPTY_BUFFERS)
    expect(mesh.fill.geometry.drawRange.count).toBe(0)
    expect(mesh.edges.geometry.drawRange.count).toBe(0)
  })

  it('disposes its geometries but leaves the shared materials alone', () => {
    const mesh = make()
    const disposed: BufferGeometry[] = []
    onDispose(mesh.fill.geometry, disposed)
    onDispose(mesh.edges.geometry, disposed)
    let materialDisposals = 0
    materials.designFill.addEventListener('dispose', () => materialDisposals++)

    disposeRoleMesh(mesh)

    expect(disposed).toHaveLength(2)
    expect(materialDisposals).toBe(0)
  })
})
