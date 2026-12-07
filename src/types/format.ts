const decimal = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const percent = new Intl.NumberFormat('en-GB', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const count = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })

export const formatNumber = (value: number) => decimal.format(value)
export const formatAreaM2 = (value: number) => `${formatNumber(value)} m²`
export const formatMetres = (value: number) => `${formatNumber(value)} m`
export const formatRatio = (value: number) => formatNumber(value)
export const formatPercent = (value: number) => percent.format(value)
export const formatCount = (value: number) => count.format(value)
