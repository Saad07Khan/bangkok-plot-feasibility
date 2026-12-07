import type { MultiPolygon, LngLat } from './geometry'
import type { BuildingType, PlotInput, PlotIssue } from './plot'
import type { Design, Floor, MeshBuffers, NotEvaluated } from './results'
import type { Ring, Vec2 } from './geometry'
import type { EdgeKey } from './plot'
import type { AppliedRule } from './rules'

export type DesignOverrides = {
  readonly floorCount?: number
  readonly floorHeightM?: number
  readonly footprintInsetM?: number
  readonly coverage?: number
}

export type EngineRequest = {
  readonly id: number
  readonly plot: PlotInput
  readonly buildingType: BuildingType
  readonly selectedDesignId?: string
  readonly overrides?: DesignOverrides
}

export type EngineInvalid = {
  readonly id: number
  readonly kind: 'invalid'
  readonly issues: readonly PlotIssue[]
}

// Assumed public right of way drawn outward from a road edge, in local metres.
export type RoadStrip = {
  readonly key: EdgeKey
  readonly widthM: number
  readonly strip: Ring
  // Pieces of the line at half width that lie on the strip, so it never crosses the plot.
  readonly centreline: readonly (readonly [Vec2, Vec2])[]
}

export type GroundSetbacks = {
  readonly band: MultiPolygon
  readonly labels: readonly {
    readonly key: EdgeKey
    readonly distanceM: number
    readonly at: Vec2
    readonly edgeAt: Vec2
    readonly insetAt: Vec2
    readonly edgeStart: Vec2
    readonly edgeEnd: Vec2
  }[]
}

export type EngineOk = {
  readonly setbacks: GroundSetbacks
  readonly id: number
  readonly kind: 'ok'
  readonly origin: LngLat
  readonly plotAreaM2: number
  readonly envelope: readonly Floor[]
  readonly rules: readonly AppliedRule[]
  readonly designs: readonly Design[]
  readonly roads: readonly RoadStrip[]
  readonly notEvaluated: readonly NotEvaluated[]
  readonly meshes: {
    readonly envelope: MeshBuffers
    readonly designs: readonly MeshBuffers[]
    readonly outside: readonly MeshBuffers[]
    readonly heightPlane: MeshBuffers
    readonly unmarked?: readonly MeshBuffers[]
    readonly checkHighlights?: readonly Readonly<
      Record<string, { readonly design: MeshBuffers; readonly outside: MeshBuffers }>
    >[]
  }
}

export type EngineResult = EngineInvalid | EngineOk

export type EngineApi = { run(request: EngineRequest): Promise<EngineResult> }
