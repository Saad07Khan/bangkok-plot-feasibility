// @vitest-environment jsdom
import type { CustomLayerInterface } from 'maplibre-gl'
import { BufferGeometry, Material, Matrix4, Mesh, type Object3D } from 'three'
import { createAppStore } from '../state/store'
import { createRenderLayer } from './layer'
import { writeOriginMatrix } from './origin'
import {
  fakeHost,
  fakeRenderer,
  okResult,
  pushResult,
  TEST_ORIGIN,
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

function drawnTriangles(scene: Object3D): number {
  let count = 0
  scene.traverse((o) => {
    if (o instanceof Mesh && o.visible) count += o.geometry.drawRange.count / 3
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
    expect(scene && drawnTriangles(scene)).toBe(2)
  })

  it('shows a result already in the store when added', () => {
    const { store, host, fake, layer } = setup()
    pushResult(store, okResult())
    layer.onAdd(host, {})
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(2)
  })

  it('keeps the last valid meshes on an invalid result and clears them when the result goes', () => {
    const { store, host, fake, layer } = setup()
    layer.onAdd(host, {})
    pushResult(store, okResult())
    const id = store.getState().beginRequest()
    store.getState().applyResult({ id, kind: 'invalid', issues: ['self-intersecting'] })
    layer.render({}, frame)
    const scene = fake.draws[0]?.scene
    expect(scene && drawnTriangles(scene)).toBe(2)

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

  it('disposes every geometry, material and the renderer on remove, and stops listening', () => {
    const { store, host, fake, layer } = setup()
    const geometryDispose = vi.spyOn(BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(Material.prototype, 'dispose')
    layer.onAdd(host, {})
    pushResult(store, okResult())

    layer.onRemove()

    expect(geometryDispose).toHaveBeenCalledTimes(4)
    expect(materialDispose).toHaveBeenCalledTimes(5)
    expect(fake.renderer.dispose).toHaveBeenCalledTimes(1)
    host.triggerRepaint.mockClear()
    pushResult(store, okResult())
    layer.render({}, frame)
    expect(host.triggerRepaint).not.toHaveBeenCalled()
    expect(fake.renderer.render).not.toHaveBeenCalled()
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
    expect(scene && drawnTriangles(scene)).toBe(2)
  })
})
