import { straightEdgeKeys } from '../geometry/plot'
import { rematchRoads } from '../geometry/road-rematching'
import { createStore } from 'zustand/vanilla'
import type { DesignOverrides, EngineOk, EngineResult } from '../types/engine'
import type { LngLat } from '../types/geometry'
import type { BuildingType, EdgeKey, PlotInput } from '../types/plot'
import type { Design } from '../types/results'
import type { LayerId, LayerVisibility } from '../types/view'

export const PLOT_HISTORY_LIMIT = 100

export type AppState = {
  readonly overridesByConcept: Readonly<Record<string, DesignOverrides>>
  setDesignOverride(id: string, field: keyof DesignOverrides, value: number): void
  resetDesign(id: string): void
  readonly sampleId: string | null
  readonly pastPlots: readonly (PlotInput | null)[]
  readonly futurePlots: readonly (PlotInput | null)[]
  readonly historyRoadKey: EdgeKey | null
  commitPlot(plot: PlotInput | null, before?: PlotInput | null, sampleId?: string): void
  deletePlot(): void
  undoPlot(): void
  redoPlot(): void
  readonly plot: PlotInput | null
  readonly buildingType: BuildingType
  readonly selectedCheckId: string | null
  selectCheck(id: string | null): void
  readonly selectedDesignId: string | null
  readonly selectedRoadKey: EdgeKey | null
  readonly layers: LayerVisibility
  setLayerVisible(id: LayerId, visible: boolean): void
  readonly result: EngineResult | null
  readonly lastOk: EngineOk | null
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

function copyPlot(plot: PlotInput | null): PlotInput | null {
  return (
    plot && {
      ring: plot.ring.map(([lng, lat]) => [lng, lat]),
      roads: plot.roads.map((road) => ({ ...road })),
    }
  )
}

function samePlot(a: PlotInput | null, b: PlotInput | null) {
  return JSON.stringify(a) === JSON.stringify(b)
}

function selectedRoad(plot: PlotInput | null, key: EdgeKey | null, previous?: PlotInput | null) {
  if (plot?.roads.some((road) => road.key === key)) return key
  const road = previous?.roads.find((road) => road.key === key)
  if (plot && previous && road) {
    const keys = straightEdgeKeys(previous.ring, road.key)
    const rematched = rematchRoads(
      previous.ring,
      plot.ring,
      previous.roads.filter((candidate) => keys.includes(candidate.key)),
    )
    const match = rematched.find((candidate) =>
      plot.roads.some((next) => next.key === candidate.key),
    )
    if (match) return match.key
  }
  return plot?.roads[0]?.key ?? null
}

function designOverrideKey(buildingType: BuildingType, id: string): string {
  return `${buildingType}:${id}`
}

export function createAppStore() {
  return createStore<AppState>()((set, get) => ({
    overridesByConcept: {},
    setDesignOverride: (id, field, value) => {
      if (
        !Number.isFinite(value) ||
        value < 0 ||
        (field === 'floorHeightM' && value === 0) ||
        (field === 'floorCount' && (!Number.isInteger(value) || value < 1)) ||
        (field === 'coverage' && value > 1)
      )
        return
      const key = designOverrideKey(get().buildingType, id)
      set({
        overridesByConcept: {
          ...get().overridesByConcept,
          [key]: { ...get().overridesByConcept[key], [field]: value },
        },
      })
    },
    resetDesign: (id) => {
      const overridesByConcept = { ...get().overridesByConcept }
      delete overridesByConcept[designOverrideKey(get().buildingType, id)]
      set({ overridesByConcept, selectedCheckId: null })
    },
    sampleId: null,
    pastPlots: [],
    futurePlots: [],
    historyRoadKey: null,
    plot: null,
    buildingType: 'condo',
    selectedDesignId: null,
    selectedCheckId: null,
    selectCheck: (selectedCheckId) => set({ selectedCheckId }),
    selectedRoadKey: null,
    layers: {
      envelope: true,
      design: true,
      heightPlane: true,
      roads: true,
      setbacks: true,
      labels: true,
      context: true,
      zone: true,
    },
    result: null,
    lastOk: null,
    pending: false,
    engineError: null,
    latestRequestId: 0,

    setPlot: (plot) =>
      set({
        plot,
        overridesByConcept: plot && get().plot ? get().overridesByConcept : {},
        selectedCheckId: null,
        sampleId: samePlot(plot, get().plot) ? get().sampleId : null,
        selectedRoadKey: selectedRoad(plot, get().selectedRoadKey, get().plot),
      }),

    commitPlot: (plot, before, sampleId) => {
      const previous = before === undefined ? get().plot : before
      const overridesByConcept = before === undefined ? {} : get().overridesByConcept
      if (samePlot(previous, plot)) {
        if (before === undefined)
          set({
            overridesByConcept,
            selectedCheckId: null,
            sampleId: sampleId ?? get().sampleId,
          })
        return
      }
      set({
        plot,
        overridesByConcept,
        selectedCheckId: null,
        sampleId: sampleId ?? null,
        selectedRoadKey: selectedRoad(plot, get().selectedRoadKey, get().plot),
        pastPlots: [...get().pastPlots, copyPlot(previous)].slice(-PLOT_HISTORY_LIMIT),
        futurePlots: [],
        historyRoadKey: null,
      })
    },

    deletePlot: () => get().commitPlot(null),

    undoPlot: () => {
      const { pastPlots, futurePlots, plot } = get()
      if (!pastPlots.length) return
      const restored = copyPlot(pastPlots.at(-1) ?? null)
      set({
        plot: restored,
        overridesByConcept: plot && restored ? get().overridesByConcept : {},
        selectedCheckId: null,
        sampleId: null,
        selectedRoadKey: selectedRoad(restored, get().selectedRoadKey, plot),
        pastPlots: pastPlots.slice(0, -1),
        futurePlots: [copyPlot(plot), ...futurePlots],
        historyRoadKey: null,
      })
    },

    redoPlot: () => {
      const { pastPlots, futurePlots, plot } = get()
      if (!futurePlots.length) return
      const restored = copyPlot(futurePlots[0] ?? null)
      set({
        plot: restored,
        overridesByConcept: plot && restored ? get().overridesByConcept : {},
        selectedCheckId: null,
        sampleId: null,
        selectedRoadKey: selectedRoad(restored, get().selectedRoadKey, plot),
        pastPlots: [...pastPlots, copyPlot(plot)].slice(-PLOT_HISTORY_LIMIT),
        futurePlots: futurePlots.slice(1),
        historyRoadKey: null,
      })
    },

    setRing: (ring) => {
      const { plot } = get()
      get().setPlot({ ring, roads: plot?.roads ?? [] })
    },

    setRoad: (key, widthM) => {
      const { plot } = get()
      if (!plot) return
      const exists = plot.roads.some((r) => r.key === key)
      const roads = exists
        ? plot.roads.map((r) => (r.key === key ? { key, widthM } : r))
        : [...plot.roads, { key, widthM }]
      const next = { ...plot, roads }
      if (samePlot(plot, next)) return
      if (exists && get().historyRoadKey === key)
        set({ plot: next, futurePlots: [], sampleId: null, selectedCheckId: null })
      else {
        get().commitPlot(next, plot)
        if (exists) set({ historyRoadKey: key })
      }
    },

    removeRoad: (key) => {
      const { plot } = get()
      if (!plot) return
      get().commitPlot({ ...plot, roads: plot.roads.filter((r) => r.key !== key) }, plot)
    },

    setBuildingType: (buildingType) => set({ buildingType, selectedCheckId: null }),

    selectDesign: (selectedDesignId) => set({ selectedDesignId, selectedCheckId: null }),

    selectRoad: (key) => set({ selectedRoadKey: selectedRoad(get().plot, key) }),

    setLayerVisible: (id, visible) => set({ layers: { ...get().layers, [id]: visible } }),

    beginRequest: () => {
      const id = get().latestRequestId + 1
      set({ latestRequestId: id, pending: true })
      return id
    },

    applyResult: (result) => {
      const { latestRequestId, selectedDesignId, selectedCheckId } = get()
      if (result.id !== latestRequestId) return
      const nextDesignId = keepSelection(selectedDesignId, result)
      const design =
        result.kind === 'ok'
          ? result.designs.find((design) => design.id === nextDesignId)
          : undefined
      set({
        result,
        selectedCheckId: design?.checks.some((check) => check.id === selectedCheckId)
          ? selectedCheckId
          : null,
        lastOk: result.kind === 'ok' ? result : get().lastOk,
        pending: false,
        engineError: null,
        selectedDesignId: nextDesignId,
      })
    },

    failRequest: (id, message) => {
      if (id !== get().latestRequestId) return
      set({ pending: false, engineError: message, selectedCheckId: null })
    },

    clearResult: () =>
      set({
        result: null,
        selectedCheckId: null,
        lastOk: null,
        pending: false,
        latestRequestId: get().latestRequestId + 1,
      }),
  }))
}

export type AppStore = ReturnType<typeof createAppStore>

// While the plot is invalid the last valid result stays on screen, marked by the status row.
export function selectShownResult(state: AppState): EngineOk | null {
  return state.result?.kind === 'ok' ? state.result : state.lastOk
}

export function selectSelectedDesign(state: AppState): Design | null {
  return selectShownResult(state)?.designs.find((d) => d.id === state.selectedDesignId) ?? null
}

export const appStore = createAppStore()

export function selectedHighlightId(
  result: EngineOk,
  design: Design | undefined,
  selectedId: string | null,
): string | null {
  if (!design || !selectedId) return null
  const check = design.checks.find((check) => check.id === selectedId)
  return check?.status === 'fail' &&
    result.meshes.checkHighlights?.[result.designs.indexOf(design)]?.[selectedId]
    ? selectedId
    : null
}

export function selectDesignOverrides(
  state: AppState,
  id: string | null,
): DesignOverrides | undefined {
  return id ? state.overridesByConcept[designOverrideKey(state.buildingType, id)] : undefined
}
