import { WebGLRenderer, type Camera, type Object3D } from 'three'
import type { AppStore } from '../state/store'
import { createResultScene, type ResultScene } from './scene'

export const RENDER_LAYER_ID = 'feasibility-3d'

export type LayerHost = {
  getCanvas(): HTMLCanvasElement
  triggerRepaint(): void
}

export type LayerRenderer = {
  autoClear: boolean
  resetState(): void
  render(scene: Object3D, camera: Camera): void
  dispose(): void
}

export type RendererFactory = (canvas: HTMLCanvasElement, gl: unknown) => LayerRenderer

type FrameInput = { readonly defaultProjectionData: { readonly mainMatrix: ArrayLike<number> } }

export type RenderLayer = {
  readonly id: string
  readonly type: 'custom'
  readonly renderingMode: '3d'
  onAdd(map: LayerHost, gl: unknown): void
  render(gl: unknown, options: FrameInput): void
  onRemove(): void
}

function createWebGLRenderer(canvas: HTMLCanvasElement, gl: unknown): WebGLRenderer {
  if (!(gl instanceof WebGL2RenderingContext)) {
    throw new Error('The 3D view needs WebGL 2, which this browser did not provide.')
  }
  return new WebGLRenderer({ canvas, context: gl, antialias: true })
}

type Session = {
  readonly renderer: LayerRenderer
  readonly view: ResultScene
  readonly unsubscribe: () => void
}

export function createRenderLayer(
  store: AppStore,
  createRenderer: RendererFactory = createWebGLRenderer,
): RenderLayer {
  let session: Session | null = null

  return {
    id: RENDER_LAYER_ID,
    type: 'custom',
    renderingMode: '3d',

    onAdd(map, gl) {
      const renderer = createRenderer(map.getCanvas(), gl)
      renderer.autoClear = false
      const view = createResultScene()
      const unsubscribe = store.subscribe((state, prev) => {
        const shown =
          (state.result !== prev.result ||
            state.selectedDesignId !== prev.selectedDesignId ||
            state.selectedCheckId !== prev.selectedCheckId ||
            state.pending !== prev.pending) &&
          view.show(state)
        const toggled = state.layers !== prev.layers && view.setLayers(state.layers)
        if (shown || toggled) map.triggerRepaint()
      })
      session = { renderer, view, unsubscribe }
      view.setLayers(store.getState().layers)
      if (view.show(store.getState())) map.triggerRepaint()
    },

    render(_gl, options) {
      if (!session) return
      session.view.setProjection(options.defaultProjectionData.mainMatrix)
      session.renderer.resetState()
      session.renderer.render(session.view.scene, session.view.camera)
    },

    onRemove() {
      if (!session) return
      session.unsubscribe()
      session.view.dispose()
      session.renderer.dispose()
      session = null
    },
  }
}
