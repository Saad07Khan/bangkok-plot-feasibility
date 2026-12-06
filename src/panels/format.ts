import type { RuleSource } from '../types/rules'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 2 })

export const formatNumber = (value: number) => number.format(value)
export const formatPercent = (value: number) => percent.format(value)
export const formatAreaM2 = (value: number) => `${number.format(value)} m²`
export const formatMetres = (value: number) => `${number.format(value)} m`

export const sourceLink = (source: RuleSource) => ({
  label: `${source.doc} ${source.clause}`,
  url: source.url,
})
