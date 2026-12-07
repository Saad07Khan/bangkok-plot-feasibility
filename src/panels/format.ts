import type { RuleSource } from '../types/rules'

export {
  formatNumber,
  formatAreaM2,
  formatMetres,
  formatRatio,
  formatCount,
  formatPercent,
} from '../types/format'

export const sourceLink = (source: RuleSource) => ({
  label: `${source.doc} ${source.clause}`,
  url: source.url,
})
