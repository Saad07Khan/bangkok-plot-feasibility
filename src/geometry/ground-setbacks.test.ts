import { expect, it } from 'vitest'
import { groundSetbacks } from './ground-setbacks'
import { preparePlot } from './plot'
import { inputFor } from './test-plots'
import { polygonArea } from './polygons'

it('measures a hand-checkable ground-floor band and every edge gap', () => {
  const plot = preparePlot(inputFor())
  const ground = [
    {
      outer: [
        { x: 6, y: 6 },
        { x: 34, y: 6 },
        { x: 34, y: 44 },
        { x: 6, y: 44 },
      ],
      holes: [],
    },
  ]
  const result = groundSetbacks(plot.ring, plot.edges, ground)
  expect(polygonArea(result.band)).toBeCloseTo(2000 - 1064, 2)
  expect(result.labels).toHaveLength(4)
  for (const label of result.labels) expect(label.distanceM).toBeCloseTo(6, 2)
})

it('preserves multiple envelope pieces and clears distance labels without an envelope', () => {
  const plot = preparePlot(inputFor())
  const result = groundSetbacks(plot.ring, plot.edges, [])
  expect(polygonArea(result.band)).toBeCloseTo(2000, 2)
  expect(result.labels).toEqual([])
})

it('keeps split envelope pieces and holes in the band', () => {
  const plot = preparePlot(inputFor())
  const rectangle = (left: number, right: number) => [
    { x: left, y: 6 },
    { x: right, y: 6 },
    { x: right, y: 44 },
    { x: left, y: 44 },
  ]
  const ground = [
    { outer: rectangle(6, 16), holes: [] },
    {
      outer: rectangle(24, 34),
      holes: [
        [
          { x: 26, y: 10 },
          { x: 26, y: 12 },
          { x: 28, y: 12 },
          { x: 28, y: 10 },
        ],
      ],
    },
  ]
  const result = groundSetbacks(plot.ring, plot.edges, ground)
  expect(polygonArea(result.band)).toBeCloseTo(2000 - 760 + 4, 2)
  expect(result.labels).toHaveLength(4)
})

it('measures from the quarter-edge anchor and retains the inset boundary for screen placement', () => {
  const plot = preparePlot(inputFor())
  const ground = [
    {
      outer: [
        { x: 6, y: 6 },
        { x: 34, y: 6 },
        { x: 34, y: 44 },
        { x: 6, y: 44 },
      ],
      holes: [],
    },
  ]
  const result = groundSetbacks(plot.ring, plot.edges, ground)
  const label = result.labels[0]
  expect(label?.edgeAt.x).toBeCloseTo(10, 2)
  expect(label?.edgeAt.y).toBeCloseTo(0, 2)
  expect(label?.insetAt.x).toBeCloseTo(10, 2)
  expect(label?.insetAt.y).toBeCloseTo(6, 2)
  expect(label?.at.y).toBeCloseTo(3, 2)
})
