import { Camera, Matrix4, Scene } from 'three'
import type { AppState } from '../state/store'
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

export type SceneInput = Pick<AppState, 'result' | 'selectedDesignId'>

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

function selectedBuffers(input: SceneInput): MeshBuffers {
  if (input.result?.kind !== 'ok') return EMPTY_BUFFERS
  const index = input.result.designs.findIndex((d) => d.id === input.selectedDesignId)
  return input.result.meshes.designs[index] ?? EMPTY_BUFFERS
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
  scene.add(design.object, envelope.object)
  let shownResult: SceneInput['result'] = null

  function placeAt(next: LngLat): void {
    if (origin && origin[0] === next[0] && origin[1] === next[1]) return
    origin = next
    writeOriginMatrix(originMatrix, next)
  }

  return {
    scene,
    camera,
    show(input) {
      // An invalid plot keeps the last valid result on screen.
      if (input.result?.kind === 'invalid') return false
      if (input.result) placeAt(input.result.origin)
      if (input.result !== shownResult) {
        shownResult = input.result
        updateRoleMesh(
          envelope,
          input.result ? envelopeGhost(input.result.envelope) : EMPTY_BUFFERS,
        )
      }
      updateRoleMesh(design, selectedBuffers(input))
      return true
    },
    setLayers(layers) {
      if (envelope.object.visible === layers.envelope && design.object.visible === layers.design)
        return false
      envelope.object.visible = layers.envelope
      design.object.visible = layers.design
      return true
    },
    setProjection(mainMatrix) {
      camera.projectionMatrix.fromArray(mainMatrix).multiply(originMatrix)
    },
    dispose() {
      disposeRoleMesh(design)
      disposeRoleMesh(envelope)
      disposeMaterials(materials)
    },
  }
}
