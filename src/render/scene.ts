import { Camera, Matrix4, Scene } from 'three'
import { selectedHighlightId, type AppState } from '../state/store'
import type { LngLat } from '../types/geometry'
import type { MeshBuffers } from '../types/results'
import type { LayerVisibility } from '../types/view'
import { envelopeGhost } from './envelopeGhost'
import { createMaterials, disposeMaterials } from './materials'
import {
  createRoleMesh,
  disposeRoleMesh,
  EMPTY_BUFFERS,
  updateRoleMesh,
  type RoleMesh,
} from './meshes'
import { writeOriginMatrix } from './origin'

export type SceneInput = Pick<
  AppState,
  'result' | 'selectedDesignId' | 'selectedCheckId' | 'pending'
>

export type ResultScene = {
  readonly scene: Scene
  readonly camera: Camera
  // Returns whether anything on screen changed.
  show(input: SceneInput): boolean
  // Returns whether visibility changed; a hidden layer keeps its buffers.
  setLayers(layers: LayerVisibility): boolean
  setProjection(mainMatrix: ArrayLike<number>): void
  dispose(): void
}

function selectedBuffers(input: SceneInput): { design: MeshBuffers; outside: MeshBuffers } {
  if (input.result?.kind !== 'ok') return { design: EMPTY_BUFFERS, outside: EMPTY_BUFFERS }
  const index = input.result.designs.findIndex((d) => d.id === input.selectedDesignId)
  const meshes = input.result.meshes
  if (input.pending) {
    return {
      design: meshes.unmarked?.[index] ?? meshes.designs[index] ?? EMPTY_BUFFERS,
      outside: EMPTY_BUFFERS,
    }
  }
  const selected = selectedHighlightId(
    input.result,
    input.result.designs[index],
    input.selectedCheckId,
  )
  const highlight = selected ? meshes.checkHighlights?.[index]?.[selected] : undefined
  if (highlight) return highlight
  return {
    design: meshes.designs[index] ?? EMPTY_BUFFERS,
    outside: meshes.outside[index] ?? EMPTY_BUFFERS,
  }
}

function named(mesh: RoleMesh, name: string): RoleMesh {
  mesh.fill.name = `${name}-fill`
  mesh.edges.name = `${name}-edges`
  return mesh
}

export function createResultScene(): ResultScene {
  const scene = new Scene()
  scene.matrixAutoUpdate = false
  const camera = new Camera()
  const originMatrix = new Matrix4()
  let origin: LngLat | null = null
  const materials = createMaterials()
  const design = named(createRoleMesh(materials, 'designFill', 'designEdges'), 'design')
  const envelope = named(createRoleMesh(materials, 'envelopeFill', 'envelopeEdges'), 'envelope')
  const outside = named(createRoleMesh(materials, 'outsideFill', 'outsideEdges'), 'outside')
  const heightPlane = named(
    createRoleMesh(materials, 'heightPlaneFill', 'envelopeEdges'),
    'height-plane',
  )
  scene.add(design.object, outside.object, envelope.object, heightPlane.object)
  let shownResult: SceneInput['result'] = null
  let shownDesign: MeshBuffers | undefined, shownOutside: MeshBuffers | undefined

  function placeAt(next: LngLat): void {
    if (origin && origin[0] === next[0] && origin[1] === next[1]) return
    origin = next
    writeOriginMatrix(originMatrix, next)
  }

  return {
    scene,
    camera,
    show(input) {
      const invalid = input.result?.kind === 'invalid'
      const result = invalid ? shownResult : input.result
      let changed = false
      if (result?.kind === 'ok') placeAt(result.origin)
      if (result !== shownResult) {
        shownResult = result
        updateRoleMesh(
          heightPlane,
          result?.kind === 'ok' ? result.meshes.heightPlane : EMPTY_BUFFERS,
        )
        updateRoleMesh(
          envelope,
          result?.kind === 'ok' ? envelopeGhost(result.envelope) : EMPTY_BUFFERS,
        )
        changed = true
      }
      const buffers = selectedBuffers({ ...input, result, pending: input.pending || invalid })
      if (buffers.design !== shownDesign) {
        updateRoleMesh(design, buffers.design)
        shownDesign = buffers.design
        changed = true
      }
      if (buffers.outside !== shownOutside) {
        updateRoleMesh(outside, buffers.outside)
        shownOutside = buffers.outside
        changed = true
      }
      return changed
    },
    setLayers(layers) {
      if (
        envelope.object.visible === layers.envelope &&
        design.object.visible === layers.design &&
        heightPlane.object.visible === layers.heightPlane
      )
        return false
      envelope.object.visible = layers.envelope
      design.object.visible = layers.design
      outside.object.visible = layers.design
      heightPlane.object.visible = layers.heightPlane
      return true
    },
    setProjection(mainMatrix) {
      camera.projectionMatrix.fromArray(mainMatrix).multiply(originMatrix)
    },
    dispose() {
      disposeRoleMesh(design)
      disposeRoleMesh(envelope)
      disposeRoleMesh(outside)
      disposeRoleMesh(heightPlane)
      disposeMaterials(materials)
    },
  }
}
