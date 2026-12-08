// @vitest-environment jsdom
import type { CustomLayerInterface } from 'maplibre-gl'
import { BufferGeometry, LineSegments, Material, Matrix4, Mesh, type Object3D } from 'three'
import { fixtureResult } from '../panels/fixtureResult'
import { createAppStore } from '../state/store'
import { createRenderLayer } from './layer'
import { writeOriginMatrix } from './origin'
import {
  GHOST_TRIANGLES,
  fakeHost,
  fakeRenderer,
  okResult,
  pushResult,
  TEST_ORIGIN,
  TRIANGLE_FLOOR,
  triangleBuffers,
} from './testing'

const MAIN = Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 2 : i / 100))
const frame = { defaultProjectionData: { mainMatrix: MAIN } }

function setup() {
  const store = createAppStore()
  const host = fakeHost()
  const fake = fakeRenderer()
  const factory = vi.fn(() => fake.renderer)
  const layer = createRenderLayer(store, factory)
  return { store, host, fake, factory, layer }
}

function drawnSegments(scene: Object3D, name: string): number {
  let count = 0
  scene.traverse((o) => {
    if (o instanceof LineSegments && o.visible && o.parent?.visible && o.name === `${name}-edges`)
      count += o.geometry.drawRange.count / 2
  })
  return count
}

function drawnTriangles(scene: Object3D): number {
  let count = 0
  scene.traverse((o) => {
    if (o instanceof Mesh && o.visible && o.parent?.visible) count += o.geometry.drawRange.count / 3
  })
  return count
}

describe('createRenderLayer', () => {
  afterEach(() => vi.restoreAllMocks())

  it('is a 3D MapLibre custom layer', () => {
    const { layer } = setup()
    const custom: CustomLayerInterface = layer
    expect(custom.type).toBe('custom')
    expect(custom.renderingMode).toBe('3d')
  })

  it('creates its renderer on the map canvas without auto clear', () => {
    const { host, fake, factory, layer } = setup()
    const gl = {}
    layer.onAdd(host, gl)
    expect(factory).toHaveBeenCalledWith(host.getCanvas(), gl)
    expect(fake.renderer.autoClear).toBe(false)
  })

  it('resets three state before every render', () => {
    const { host, fake, layer } = setup()
    layer.onAdd(host, {})
    layer.render({}, frame)
    layer.render({}, frame)
    expect(fake.order).toEqual(['reset', 'render', 'reset', 'render'])
  })

  it('projects with the map matrix times the origin matrix', () => {
    const { store, host, fake, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    layer.render({}, frame)
    const expected = new Matrix4()
      .fromArray(MAIN)
      .multiply(writeOriginMatrix(new Matrix4(), TEST_ORIGIN))
    expect(fake.draws[0]?.camera.projectionMatrix.elements).toEqual(expected.elements)
  })

  it('rebuilds the origin when the result origin changes', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    pushResult(store, okResult({ origin: [100.5, 13.7] }))
    layer.render({}, frame)
    const expected = new Matrix4()
      .fromArray(MAIN)
      .multiply(writeOriginMatrix(new Matrix4(), [100.5, 13.7]))
    expect(fake.draws[0]?.camera.projectionMatrix.elements).toEqual(expected.elements)
  })

  it('draws the envelope and the selected design from the result', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    pushResult(store, okResult({ designs: [triangleBuffers(3), triangleBuffers(6)] }))
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(GHOST_TRIANGLES + 1)
  })

  it('shows a result already in the store when added', () => {
    const { store, host, fake, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(GHOST_TRIANGLES + 1)
  })

  it('keeps the last valid meshes on an invalid result and clears them when the result goes', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    pushResult(store, okResult())
    const id = store.getState().beginRequest()
    store.getState().applyResult({ id, kind: 'invalid', issues: ['self-intersecting'] })
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(GHOST_TRIANGLES + 1)

    store.setState({ result: null })
    layer.render({}, frame)
    expect(scene && drawnTriangles(scene)).toBe(0)
  })

  it('repaints only when the result or the selected design changes', () => {
    const { store, host, layer } = setup()
    layer.onAdd(host, {})
    host.triggerRepaint.mockClear()

    store.getState().setBuildingType('house')
    store.getState().beginRequest()
    layer.render({}, frame)
    layer.render({}, frame)
    expect(host.triggerRepaint).not.toHaveBeenCalled()

    pushResult(store, okResult({ designs: [triangleBuffers(3), triangleBuffers(6)] }))
    expect(host.triggerRepaint).toHaveBeenCalledTimes(1)

    store.getState().selectDesign('design-1')
    expect(host.triggerRepaint).toHaveBeenCalledTimes(2)

    const id = store.getState().beginRequest()
    store.getState().applyResult({ id, kind: 'invalid', issues: ['too-small'] })
    expect(host.triggerRepaint).toHaveBeenCalledTimes(2)
  })

  it('draws the envelope as a ghost of its tiers, not the stacked floor mesh', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    const floors = [0, 1, 2, 3].map((index) => ({ ...TRIANGLE_FLOOR, index, baseM: index * 3 }))
    pushResult(store, okResult({ envelope: floors }))
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(GHOST_TRIANGLES + 1)
    expect(scene && drawnSegments(scene, 'envelope')).toBe(9)
  })

  it('shows and hides the envelope and the design from the layer switches, repainting once each', () => {
    const { store, host, fake, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    host.triggerRepaint.mockClear()
    store.getState().setLayerVisible('envelope', false)
    expect(host.triggerRepaint).toHaveBeenCalledTimes(1)
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(1)
    store.getState().setLayerVisible('design', false)
    expect(scene && drawnTriangles(scene)).toBe(0)
    store.getState().setLayerVisible('labels', false)
    expect(host.triggerRepaint).toHaveBeenCalledTimes(2)
  })

  it('applies the layer switches when added again after a context loss', () => {
    const { store, host, fake, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    layer.onRemove()
    store.getState().setLayerVisible('envelope', false)
    layer.onAdd(host, {})
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(1)
  })

  it('swaps the design mesh when another concept is selected', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    pushResult(store, okResult({ designs: [triangleBuffers(3), triangleBuffers(6)] }))
    store.getState().selectDesign('design-1')
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    let z = NaN
    scene?.traverse((o) => {
      if (o instanceof Mesh && o.name === 'design-fill')
        z = o.geometry.getAttribute('position').getZ(0)
    })
    expect(z).toBe(6)
  })

  it('switches from combined red to a selected failure and hides stale red while pending', () => {
    const { store, host, fake, layer } = setup()
    const result = okResult()
    pushResult(store, {
      ...result,
      designs: result.designs.map((design) => ({
        ...design,
        checks: ['far', 'osr'].map((id) => {
          const check = fixtureResult.designs[0]?.checks[0]
          if (!check) throw new Error('Missing check')
          return { ...check, id, status: 'fail' as const }
        }),
      })),
      meshes: {
        ...result.meshes,
        unmarked: [triangleBuffers(3)],
        outside: [triangleBuffers(10)],
        checkHighlights: [
          {
            far: { design: triangleBuffers(4), outside: triangleBuffers(20) },
            osr: {
              design: triangleBuffers(3),
              outside: {
                positions: new Float32Array(),
                indices: new Uint32Array(),
                edges: triangleBuffers(0).edges,
              },
            },
          },
        ],
      },
    })
    layer.onAdd(host, {})
    store.getState().selectCheck('far')
    layer.render({}, frame)
    const outside = fake.draws.at(-1)?.scene.getObjectByName('outside-fill')
    if (!(outside instanceof Mesh)) throw new Error('Missing outside mesh')
    expect(outside.geometry.getAttribute('position').getZ(0)).toBe(20)
    store.getState().selectCheck('osr')
    expect(outside.geometry.drawRange.count).toBe(0)
    store.getState().selectCheck('fire-road')
    expect(outside.geometry.getAttribute('position').getZ(0)).toBe(10)
    store.getState().selectCheck(null)
    expect(outside.geometry.getAttribute('position').getZ(0)).toBe(10)
    store.getState().beginRequest()
    expect(outside.geometry.drawRange.count).toBe(0)
  })

  it('disposes every geometry, material and the renderer on remove, and stops listening', () => {
    const { store, host, fake, layer } = setup()
    const geometryDispose = vi.spyOn(BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(Material.prototype, 'dispose')
    layer.onAdd(host, {})
    pushResult(store, okResult())

    layer.onRemove()

    expect(geometryDispose).toHaveBeenCalledTimes(8)
    expect(materialDispose).toHaveBeenCalledTimes(7)
    expect(fake.renderer.dispose).toHaveBeenCalledTimes(1)
    host.triggerRepaint.mockClear()
    pushResult(store, okResult())
    layer.render({}, frame)
    expect(host.triggerRepaint).not.toHaveBeenCalled()
    expect(fake.renderer.render).not.toHaveBeenCalled()
  })

  it('selects matching red volume and controls height-plane visibility independently after restoration', () => {
    const { store, host, fake, layer } = setup()
    const result = okResult({ designs: [triangleBuffers(3), triangleBuffers(6)] })
    pushResult(store, {
      ...result,
      meshes: {
        ...result.meshes,
        outside: [triangleBuffers(30), triangleBuffers(60)],
        heightPlane: triangleBuffers(12),
      },
    })
    layer.onAdd(host, {})
    store.getState().selectDesign('design-1')
    layer.render({}, frame)
    const scene = fake.draws[0]!.scene
    const outside = scene.getObjectByName('outside-fill')
    expect(outside).toBeInstanceOf(Mesh)
    if (!(outside instanceof Mesh)) throw new Error('Missing outside mesh')
    expect(outside.geometry.getAttribute('position').getZ(0)).toBe(60)
    store.getState().setLayerVisible('design', false)
    expect(outside.parent?.visible).toBe(false)
    expect(scene.getObjectByName('height-plane-fill')?.parent?.visible).toBe(true)
    store.getState().setLayerVisible('heightPlane', false)
    layer.onRemove()
    layer.onAdd(host, {})
    layer.render({}, frame)
    expect(fake.draws.at(-1)?.scene.getObjectByName('height-plane-fill')?.parent?.visible).toBe(
      false,
    )
  })

  it('can be added again after a remove, as after a context loss', () => {
    const { store, host, fake, factory, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    layer.onRemove()
    layer.onAdd(host, {})
    layer.render({}, frame)
    expect(factory).toHaveBeenCalledTimes(2)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(GHOST_TRIANGLES + 1)
  })
})
