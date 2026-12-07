import { EMPTY_BUFFERS } from './meshes'
import { vi } from 'vitest'
import type { Camera, Object3D } from 'three'
import type { AppStore } from '../state/store'
import type { EngineOk } from '../types/engine'
import type { LngLat } from '../types/geometry'
import type { Design, Floor, MeshBuffers } from '../types/results'
import type { LayerRenderer } from './layer'

export const TEST_ORIGIN: LngLat = [100.56, 13.73]

// One triangle with its outline, lifted to heightM.
export function triangleBuffers(heightM = 0): MeshBuffers {
  return {
    positions: new Float32Array([0, 0, heightM, 10, 0, heightM, 0, 10, heightM]),
    indices: new Uint32Array([0, 1, 2]),
    edges: new Float32Array([0, 0, heightM, 10, 0, heightM]),
  }
}

// One storey whose outline is the triangle above; its ghost is three wall quads.
export const TRIANGLE_FLOOR: Floor = {
  index: 0,
  baseM: 0,
  heightM: 3,
  area: [
    {
      outer: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ],
      holes: [],
    },
  ],
  areaM2: 50,
}
export const GHOST_TRIANGLES = 6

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

export function okResult(
  overrides: {
    origin?: LngLat
    designs?: readonly MeshBuffers[]
    envelope?: readonly Floor[]
  } = {},
): Omit<EngineOk, 'id'> {
  const designs = overrides.designs ?? [triangleBuffers(3)]
  return {
    kind: 'ok',
    setbacks: { band: [], labels: [] },
    roads: [],
    notEvaluated: [],
    origin: overrides.origin ?? TEST_ORIGIN,
    plotAreaM2: 0,
    envelope: overrides.envelope ?? [TRIANGLE_FLOOR],
    rules: [],
    designs: designs.map((_, i) => design(`design-${i}`)),
    meshes: {
      envelope: triangleBuffers(),
      designs,
      outside: designs.map(() => EMPTY_BUFFERS),
      heightPlane: EMPTY_BUFFERS,
    },
  }
}

export function pushResult(store: AppStore, result: Omit<EngineOk, 'id'>): void {
  const id = store.getState().beginRequest()
  store.getState().applyResult({ ...result, id })
}

export type DrawCall = { readonly scene: Object3D; readonly camera: Camera }

export function fakeRenderer() {
  const draws: DrawCall[] = []
  const order: string[] = []
  const renderer = {
    autoClear: true,
    resetState: vi.fn(() => {
      order.push('reset')
    }),
    render: vi.fn((scene: Object3D, camera: Camera) => {
      order.push('render')
      draws.push({ scene, camera })
    }),
    dispose: vi.fn(),
  } satisfies LayerRenderer
  return { renderer, draws, order }
}

export function fakeHost() {
  const canvas = document.createElement('canvas')
  return { getCanvas: () => canvas, triggerRepaint: vi.fn() }
}
