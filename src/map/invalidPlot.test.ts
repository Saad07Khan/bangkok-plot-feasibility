import { expect, it } from 'vitest'
import { inputFor } from '../geometry/test-plots'
import { crossingEdges } from './invalidPlot'

it('marks only the actual crossing segments of the supplied invalid ring', () => {
  const plot = inputFor([
    { x: 0, y: 0 },
    { x: 40, y: 40 },
    { x: 0, y: 40 },
    { x: 40, y: 0 },
  ])
  expect(crossingEdges(plot).features.map((feature) => feature.geometry.coordinates)).toEqual([
    [[...(plot.ring[0] ?? [])], [...(plot.ring[1] ?? [])]],
    [[...(plot.ring[2] ?? [])], [...(plot.ring[3] ?? [])]],
  ])
  expect(crossingEdges(inputFor()).features).toEqual([])
  expect(crossingEdges(null).features).toEqual([])
})
