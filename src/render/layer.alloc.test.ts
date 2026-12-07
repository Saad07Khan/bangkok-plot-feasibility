// @vitest-environment jsdom
import { createAppStore } from '../state/store'
import { createRenderLayer } from './layer'
import {
  fakeHost,
  fakeRenderer,
  okResult,
  pushResult,
  TRIANGLE_FLOOR,
  triangleBuffers,
} from './testing'

const constructed = vi.hoisted(() => ({ count: 0 }))

function counting<T extends new (...args: never[]) => object>(target: T): T {
  return new Proxy(target, {
    construct(base, args, newTarget) {
      constructed.count++
      return Reflect.construct(base, args, newTarget)
    },
  })
}

vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>()
  return {
    ...three,
    Matrix4: counting(three.Matrix4),
    Vector3: counting(three.Vector3),
    Vector4: counting(three.Vector4),
    Quaternion: counting(three.Quaternion),
    Color: counting(three.Color),
    Sphere: counting(three.Sphere),
    Box3: counting(three.Box3),
    BufferGeometry: counting(three.BufferGeometry),
    BufferAttribute: counting(three.BufferAttribute),
  }
})

describe('render loop', () => {
  afterEach(() => vi.restoreAllMocks())

  it('constructs nothing per frame', () => {
    const store = createAppStore()
    pushResult(store, okResult())
    const layer = createRenderLayer(store, () => fakeRenderer().renderer)
    layer.onAdd(fakeHost(), {})
    const frame = { defaultProjectionData: { mainMatrix: new Float64Array(16).fill(1) } }
    layer.render({}, frame)

    const before = constructed.count
    expect(before).toBeGreaterThan(0)
    const typedArrays = vi.spyOn(globalThis, 'Float32Array')
    for (let i = 0; i < 100; i++) layer.render({}, frame)

    expect(constructed.count).toBe(before)
    expect(typedArrays).not.toHaveBeenCalled()
  })

  it('keeps GPU buffers flat over 100 edits and layer switches', () => {
    const store = createAppStore()
    const layer = createRenderLayer(store, () => fakeRenderer().renderer)
    layer.onAdd(fakeHost(), {})
    pushResult(store, okResult())
    const before = constructed.count
    for (let i = 0; i < 100; i++) {
      const floors = [{ ...TRIANGLE_FLOOR, heightM: 3 + i }]
      const result = okResult({ envelope: floors, designs: [triangleBuffers(i)] })
      pushResult(store, {
        ...result,
        meshes: {
          ...result.meshes,
          outside: [triangleBuffers(i + 1)],
          heightPlane: triangleBuffers(i + 2),
        },
      })
      store.getState().setLayerVisible('envelope', i % 2 === 0)
      store.getState().setLayerVisible('heightPlane', i % 2 === 0)
    }
    expect(constructed.count).toBe(before)
    layer.onRemove()
  })
})
