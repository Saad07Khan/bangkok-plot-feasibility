import type { LngLat } from './geometry'
import type { BuildingType, PlotInput, PlotIssue } from './plot'
import type { Design, Floor, MeshBuffers } from './results'
import type { AppliedRule } from './rules'

export type EngineRequest = {
  readonly id: number
  readonly plot: PlotInput
  readonly buildingType: BuildingType
}

export type EngineInvalid = {
  readonly id: number
  readonly kind: 'invalid'
  readonly issues: readonly PlotIssue[]
}

export type EngineOk = {
  readonly id: number
  readonly kind: 'ok'
  readonly origin: LngLat
  readonly plotAreaM2: number
  readonly envelope: readonly Floor[]
  readonly rules: readonly AppliedRule[]
  readonly designs: readonly Design[]
  readonly meshes: { readonly envelope: MeshBuffers; readonly designs: readonly MeshBuffers[] }
}

export type EngineResult = EngineInvalid | EngineOk

export type EngineApi = { run(request: EngineRequest): Promise<EngineResult> }
