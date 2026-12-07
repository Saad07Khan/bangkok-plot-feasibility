import { expect, it } from 'vitest'
import { simplifyRing } from './simplify'

it('reduces a wobbly side to one edge and preserves real corners', () => {
  const ring = [
    { x: 0, y: 0 },
    { x: 5, y: 0.2 },
    { x: 10, y: -0.2 },
    { x: 20, y: 0 },
    { x: 20, y: 20 },
    { x: 0, y: 20 },
  ]
  expect(simplifyRing(ring, 0.5)).toEqual([ring[0], ring[3], ring[4], ring[5]])
})

it('handles closed, duplicate, clockwise and thin rings', () => {
  const ring = [
    { x: 0, y: 0 },
    { x: 0, y: 20 },
    { x: 0.1, y: 20 },
    { x: 0.1, y: 0 },
  ]
  expect(simplifyRing([...ring, { x: 0, y: 0 }], 0.5).length).toBeLessThan(4)
  expect(simplifyRing([], 0.5)).toEqual([])
})
