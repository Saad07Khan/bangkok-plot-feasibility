const oneDecimal = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })

export function formatLengthM(metres: number): string {
  return `${oneDecimal.format(metres)} m`
}

export function formatAreaM2(squareMetres: number): string {
  return `${oneDecimal.format(squareMetres)} m²`
}
