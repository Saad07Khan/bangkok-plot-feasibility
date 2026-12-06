import { formatAreaM2, formatLengthM } from './format'

describe('map formatters', () => {
  it('writes lengths in metres with at most one decimal', () => {
    expect(formatLengthM(24.34)).toBe('24.3 m')
    expect(formatLengthM(12)).toBe('12 m')
    expect(formatLengthM(1234.56)).toBe('1,234.6 m')
  })
  it('writes areas in square metres with at most one decimal', () => {
    expect(formatAreaM2(2000)).toBe('2,000 m²')
    expect(formatAreaM2(612.345)).toBe('612.3 m²')
  })
})
