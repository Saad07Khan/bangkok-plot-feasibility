import type { DesignOverrides } from './engine'
import type { MultiPolygon } from './geometry'
import type { RuleSource } from './rules'
import type { EdgeKey } from './plot'

export type Floor = {
  readonly index: number
  readonly baseM: number
  readonly heightM: number
  readonly area: MultiPolygon
  readonly areaM2: number
}

export type Metrics = {
  readonly plotAreaM2: number
  readonly footprintM2: number
  readonly gfaM2: number
  readonly far: number
  readonly openSpaceM2: number
  readonly osr: number
  readonly coverage: number
  readonly heightM: number
  readonly floorCount: number
}

// Same values as the UI StatusChip; 'warn' marks a check that rests on an assumption the user must confirm.
export type CheckStatus = 'pass' | 'fail' | 'warn' | 'info'

// Groups for the inspector; each category is one collapsible section.
export type CheckCategory =
  'zoning' | 'classification' | 'roads' | 'setbacks' | 'height' | 'far-open-space' | 'fire-access'

export type Check = {
  readonly id: string
  readonly label: string
  readonly category: CheckCategory
  readonly status: CheckStatus
  readonly actual: string
  readonly limit: string
  readonly margin: string
  readonly source: RuleSource
  // A calculated remedy shown to the user, never applied automatically.
  readonly suggestion?: string
  readonly notApplicableReason?: string
  readonly detail?: string
  readonly numericGap?: string
  readonly failureSummary?: string
  readonly numeric?: {
    readonly actual: number
    readonly limit: number
    readonly minimum: boolean
    readonly unit: string
  }
  readonly explanation?: string
  readonly visual?:
    | { readonly kind: 'volume' | 'footprint' }
    | {
        readonly kind: 'roads'
        readonly roads: readonly {
          readonly key: EdgeKey
          readonly actual: number
          readonly required: number
          readonly reason: 'width' | 'frontage'
        }[]
      }
}

// A rule that applies but the tool does not model, shown with its source instead of a pass.
export type NotEvaluated = {
  readonly id: string
  readonly label: string
  readonly reason: string
  readonly source: RuleSource
}

export type BuildingClass = {
  readonly highRise: boolean
  readonly large: boolean
  readonly extraLarge: boolean
}

export type Concept = 'low-rise' | 'tower'

export type FloorViolation = {
  readonly floorIndex: number
  readonly outsideEnvelope: MultiPolygon
  readonly outsideEnvelopeM2: number
  // The entire crossing FAR floor and all upper floors are highlighted, not an arbitrary partial plate.
  readonly exceedsFar: boolean
}

export type Design = {
  readonly id: string
  readonly name: string
  readonly concept: Concept
  // True only when every modeled check passes; 'warn' checks don't block it.
  readonly fits: boolean
  // Plain reason when the concept can't fit or crossed a class threshold.
  readonly note: string | null
  readonly generated?: Required<DesignOverrides>
  readonly floors: readonly Floor[]
  readonly violations: readonly FloorViolation[]
  readonly metrics: Metrics
  readonly checks: readonly Check[]
  readonly buildingClass: BuildingClass
}

export type MeshBuffers = {
  readonly positions: Float32Array
  readonly indices: Uint32Array
  readonly edges: Float32Array
}
