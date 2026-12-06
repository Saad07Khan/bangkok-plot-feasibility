import { createStore } from 'zustand/vanilla'
import type { EngineResult } from '../types/engine'
import type { LngLat } from '../types/geometry'
import type { BuildingType, EdgeKey, PlotInput } from '../types/plot'
import type { Design } from '../types/results'

export type AppState = {
  readonly plot: PlotInput | null
  readonly buildingType: BuildingType
  readonly selectedDesignId: string | null
  readonly selectedRoadKey: EdgeKey | null
  readonly result: EngineResult | null
  readonly pending: boolean
  readonly engineError: string | null
  readonly latestRequestId: number
  setPlot(plot: PlotInput | null): void
  setRing(ring: readonly LngLat[]): void
  setRoad(key: EdgeKey, widthM: number): void
  removeRoad(key: EdgeKey): void
  setBuildingType(type: BuildingType): void
  selectDesign(id: string): void
  selectRoad(key: EdgeKey | null): void
  beginRequest(): number
  applyResult(result: EngineResult): void
  failRequest(id: number, message: string): void
  clearResult(): void
}

function keepSelection(selected: string | null, result: EngineResult): string | null {
  if (result.kind !== 'ok') return selected
  if (result.designs.some((d) => d.id === selected)) return selected
  return result.designs[0]?.id ?? null
}

export function createAppStore() {
  return createStore<AppState>()((set, get) => ({
    plot: null,
    buildingType: 'condo',
    selectedDesignId: null,
    selectedRoadKey: null,
    result: null,
    pending: false,
    engineError: null,
    latestRequestId: 0,

    setPlot: (plot) => set({ plot }),

    setRing: (ring) => {
      const { plot } = get()
      set({ plot: { ring, roads: plot?.roads ?? [] } })
    },

    setRoad: (key, widthM) => {
      const { plot } = get()
      if (!plot) return
      const exists = plot.roads.some((r) => r.key === key)
      const roads = exists
        ? plot.roads.map((r) => (r.key === key ? { key, widthM } : r))
        : [...plot.roads, { key, widthM }]
      set({ plot: { ...plot, roads } })
    },

    removeRoad: (key) => {
      const { plot } = get()
      if (!plot) return
      const selectedRoadKey = get().selectedRoadKey === key ? null : get().selectedRoadKey
      set({ plot: { ...plot, roads: plot.roads.filter((r) => r.key !== key) }, selectedRoadKey })
    },

    setBuildingType: (buildingType) => set({ buildingType }),

    selectDesign: (selectedDesignId) => set({ selectedDesignId }),

    selectRoad: (selectedRoadKey) => set({ selectedRoadKey }),

    beginRequest: () => {
      const id = get().latestRequestId + 1
      set({ latestRequestId: id, pending: true })
      return id
    },

    applyResult: (result) => {
      const { latestRequestId, selectedDesignId } = get()
      if (result.id !== latestRequestId) return
      set({
        result,
        pending: false,
        engineError: null,
        selectedDesignId: keepSelection(selectedDesignId, result),
      })
    },

    failRequest: (id, message) => {
      if (id !== get().latestRequestId) return
      set({ pending: false, engineError: message })
    },

    clearResult: () =>
      set({ result: null, pending: false, latestRequestId: get().latestRequestId + 1 }),
  }))
}

export type AppStore = ReturnType<typeof createAppStore>

export function selectSelectedDesign(state: AppState): Design | null {
  if (state.result?.kind !== 'ok') return null
  return state.result.designs.find((d) => d.id === state.selectedDesignId) ?? null
}

export const appStore = createAppStore()
