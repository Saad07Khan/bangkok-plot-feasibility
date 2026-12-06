import type { MultiPolygon } from './geometry'
import type { RuleSource } from './rules'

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
export type CheckStatus = 'pass' | 'fail' | 'warn'

export type Check = {
  readonly id: string
  readonly label: string
  readonly status: CheckStatus
  readonly actual: string
  readonly limit: string
  readonly margin: string
  readonly source: RuleSource
}

export type BuildingClass = {
  readonly highRise: boolean
  readonly large: boolean
  readonly extraLarge: boolean
}

export type Design = {
  readonly id: string
  readonly name: string
  readonly floors: readonly Floor[]
  readonly metrics: Metrics
  readonly checks: readonly Check[]
  readonly buildingClass: BuildingClass
}

export type MeshBuffers = {
  readonly positions: Float32Array
  readonly indices: Uint32Array
  readonly edges: Float32Array
}
