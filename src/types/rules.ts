// UNVERIFIED is only for not-evaluated items taken from research we have not re-read at source.
export type RuleStatus = 'VERIFIED' | 'CROSS-CHECKED' | 'UNVERIFIED'

export type RuleSource = {
  readonly doc: string
  readonly clause: string
  readonly url: string
  readonly status: RuleStatus
}

export type AppliedRule = {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly shortValue?: string
  readonly source: RuleSource
}
