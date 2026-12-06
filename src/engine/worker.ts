import { wrap } from 'comlink'
import type { AppStore } from '../state/store'
import type { EngineApi } from '../types/engine'
import { startEngineBridge } from './bridge'

const ENGINE_DID_NOT_START = 'The engine did not start. Reload the page to try again.'

export function startEngine(store: AppStore): () => void {
  const worker = new Worker(new URL('../worker/engine.worker.ts', import.meta.url), {
    type: 'module',
  })
  const failToStart = () =>
    store.getState().failRequest(store.getState().latestRequestId, ENGINE_DID_NOT_START)
  worker.addEventListener('error', failToStart)
  const stop = startEngineBridge(store, wrap<EngineApi>(worker))
  return () => {
    stop()
    worker.removeEventListener('error', failToStart)
    worker.terminate()
  }
}
