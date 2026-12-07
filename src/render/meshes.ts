import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  LineSegments,
  Mesh,
  type LineBasicMaterial,
  type MeshBasicMaterial,
  type Object3D,
} from 'three'
import type { MeshBuffers } from '../types/results'
import { RENDER_ORDER, type RenderMaterials } from './materials'

// Starting capacity in vertices (and indices), big enough for a typical plot so dragging rarely reallocates.
export const MIN_CAPACITY = 1024

export const EMPTY_BUFFERS: MeshBuffers = {
  positions: new Float32Array(0),
  indices: new Uint32Array(0),
  edges: new Float32Array(0),
}

type FillRole = 'designFill' | 'outsideFill' | 'envelopeFill' | 'heightPlaneFill'
type EdgeRole = 'designEdges' | 'envelopeEdges' | 'outsideEdges'

type PositionGeometry = BufferGeometry<{ position: BufferAttribute }>

export type RoleMesh = {
  readonly object: Group
  readonly fill: Mesh<PositionGeometry, MeshBasicMaterial>
  readonly edges: LineSegments<PositionGeometry, LineBasicMaterial>
}

export function grownCapacity(current: number, needed: number): number {
  let capacity = Math.max(current, MIN_CAPACITY)
  while (capacity < needed) capacity *= 2
  return capacity
}

function dynamicAttribute(array: Float32Array | Uint32Array, itemSize: number): BufferAttribute {
  return new BufferAttribute(array, itemSize).setUsage(DynamicDrawUsage)
}

function fillGeometry(vertexCapacity: number, indexCapacity: number): PositionGeometry {
  const geometry: PositionGeometry = new BufferGeometry()
  geometry.setAttribute('position', dynamicAttribute(new Float32Array(vertexCapacity * 3), 3))
  geometry.setIndex(dynamicAttribute(new Uint32Array(indexCapacity), 1))
  return geometry
}

function lineGeometry(vertexCapacity: number): PositionGeometry {
  const geometry: PositionGeometry = new BufferGeometry()
  geometry.setAttribute('position', dynamicAttribute(new Float32Array(vertexCapacity * 3), 3))
  return geometry
}

function writeAttribute(attribute: BufferAttribute, data: Float32Array | Uint32Array): void {
  if (data.length === 0) return
  attribute.array.set(data)
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0, data.length)
  attribute.needsUpdate = true
}

function staticChild<T extends Object3D>(object: T, renderOrder: number): T {
  object.renderOrder = renderOrder
  object.matrixAutoUpdate = false
  return object
}

export function createRoleMesh(
  materials: RenderMaterials,
  fillRole: FillRole,
  edgeRole: EdgeRole,
): RoleMesh {
  const fill = staticChild(
    new Mesh(fillGeometry(MIN_CAPACITY, MIN_CAPACITY), materials[fillRole]),
    RENDER_ORDER[fillRole],
  )
  const edges = staticChild(
    new LineSegments(lineGeometry(MIN_CAPACITY), materials[edgeRole]),
    RENDER_ORDER[edgeRole],
  )
  const object = new Group()
  object.matrixAutoUpdate = false
  object.add(fill, edges)
  return { object, fill, edges }
}

function updateFill(mesh: RoleMesh, positions: Float32Array, indices: Uint32Array): void {
  const current = mesh.fill.geometry
  const vertexCapacity = current.getAttribute('position').count
  const indexCapacity = current.index?.count ?? 0
  const vertices = positions.length / 3
  if (vertices > vertexCapacity || indices.length > indexCapacity) {
    current.dispose()
    mesh.fill.geometry = fillGeometry(
      grownCapacity(vertexCapacity, vertices),
      grownCapacity(indexCapacity, indices.length),
    )
  }
  const geometry = mesh.fill.geometry
  writeAttribute(geometry.getAttribute('position'), positions)
  if (geometry.index) writeAttribute(geometry.index, indices)
  geometry.setDrawRange(0, indices.length)
  geometry.computeBoundingSphere()
}

function updateEdges(mesh: RoleMesh, edges: Float32Array): void {
  const current = mesh.edges.geometry
  const capacity = current.getAttribute('position').count
  const vertices = edges.length / 3
  if (vertices > capacity) {
    current.dispose()
    mesh.edges.geometry = lineGeometry(grownCapacity(capacity, vertices))
  }
  const geometry = mesh.edges.geometry
  writeAttribute(geometry.getAttribute('position'), edges)
  geometry.setDrawRange(0, vertices)
  geometry.computeBoundingSphere()
}

export function updateRoleMesh(mesh: RoleMesh, buffers: MeshBuffers): void {
  updateFill(mesh, buffers.positions, buffers.indices)
  updateEdges(mesh, buffers.edges)
}

// Materials are shared between role meshes and disposed by their owner.
export function disposeRoleMesh(mesh: RoleMesh): void {
  mesh.fill.geometry.dispose()
  mesh.edges.geometry.dispose()
}
