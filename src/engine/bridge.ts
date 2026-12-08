import { selectDesignOverrides, type AppState, type AppStore } from '../state/store'
import type { EngineApi } from '../types/engine'

const ENGINE_FAILED = 'The engine stopped on this plot. Edit the plot to try again.'

const inputsChanged = (state: AppState, prev: AppState) =>
  state.plot !== prev.plot ||
  state.buildingType !== prev.buildingType ||
  state.selectedDesignId !== prev.selectedDesignId ||
  state.overridesByConcept !== prev.overridesByConcept

// One call in flight; edits made meanwhile collapse into a single follow-up run with the latest inputs.
export function startEngineBridge(store: AppStore, api: Pick<EngineApi, 'run'>): () => void {
  let inFlight = false
  let dirty = false
  let stopped = false

  const send = () => {
    dirty = false
    const state = store.getState()
    const { plot, buildingType, selectedDesignId } = state
    if (!plot) {
      store.getState().clearResult()
      return
    }
    inFlight = true
    const id = store.getState().beginRequest()
    api
      .run({
        id,
        plot,
        buildingType,
        ...(selectedDesignId
          ? { selectedDesignId, overrides: selectDesignOverrides(state, selectedDesignId) }
          : {}),
      })
      .then((result) => {
        if (!stopped && !dirty) store.getState().applyResult(result)
      })
      .catch(() => {
        if (!stopped && !dirty) store.getState().failRequest(id, ENGINE_FAILED)
      })
      .finally(() => {
        inFlight = false
        if (dirty && !stopped) send()
      })
  }

  const schedule = () => {
    if (inFlight) {
      dirty = true
      if (!store.getState().plot) store.getState().clearResult()
      return
    }
    send()
  }

  const unsubscribe = store.subscribe((state, prev) => {
    if (inputsChanged(state, prev)) schedule()
  })
  if (store.getState().plot) schedule()

  return () => {
    stopped = true
    unsubscribe()
  }
}
