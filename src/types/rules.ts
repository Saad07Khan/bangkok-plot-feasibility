export type RuleStatus = 'VERIFIED' | 'CROSS-CHECKED'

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
  readonly source: RuleSource
}
