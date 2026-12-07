import { formatAreaM2, formatLengthM } from './format'

describe('map formatters', () => {
  it('writes lengths in metres with two fixed decimals', () => {
    expect(formatLengthM(24.34)).toBe('24.34 m')
    expect(formatLengthM(12)).toBe('12.00 m')
    expect(formatLengthM(1234.56)).toBe('1,234.56 m')
  })
  it('writes areas in square metres with two fixed decimals', () => {
    expect(formatAreaM2(2000)).toBe('2,000.00 m²')
    expect(formatAreaM2(612.345)).toBe('612.35 m²')
  })
})
