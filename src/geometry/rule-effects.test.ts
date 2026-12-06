import { describe, expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { buildEnvelope } from './envelope'
import { policyFor } from '../worker/policy'
import { fixtureEdges } from './test-plots'
import { polygonArea } from './polygons'
import { setbacks } from './setbacks'
import type { GeometryPolicy } from './setbacks'

const ordinary = { highRise: false, large: false, extraLarge: false, roadTiers: true }
const high = { ...ordinary, highRise: true }
function volume(p: GeometryPolicy, cls = ordinary, index = 0) {
  const f = plotFixtures[index]
  if (!f) throw new Error('Missing fixture')
  return buildEnvelope(f.ring, fixtureEdges(index), cls, p).reduce(
    (s, f) => s + f.areaM2 * f.heightM,
    0,
  )
}
describe('each envelope rule visibly changes allowed volume', () => {
  it.each(['road setback', 'side setback', 'high-rise setback', 'clear space', 'height from road'])(
    'has an effect when %s is removed',
    (rule) => {
      const policy = policyFor()
      const removed = { ...policy }
      let cls = ordinary
      switch (rule) {
        case 'road setback':
          removed.roadCentreM = 0
          removed.roadRatio = 0
          removed.roadWideM = 0
          break
        case 'side setback':
          removed.sideLowM = 0
          removed.sideUpperM = 0
          break
        case 'high-rise setback':
          removed.specialSetbackM = 0
          cls = high
          break
        case 'clear space':
          removed.clearLowM = 0
          removed.clearUpperM = 0
          break
        case 'height from road': {
          const f = plotFixtures[0]
          if (!f) throw new Error('Missing fixture')
          const floors = buildEnvelope(f.ring, fixtureEdges(0), cls, policy)
          const withoutHeight = floors.reduce(
            (sum, floor) =>
              sum +
              polygonArea(
                setbacks(
                  f.ring,
                  fixtureEdges(0),
                  cls,
                  floor.baseM + floor.heightM,
                  floor.index,
                  policy,
                ),
              ) *
                floor.heightM,
            0,
          )
          expect(withoutHeight).toBeGreaterThan(volume(policy, cls) + 0.01)
          return
        }
      }
      expect(volume(removed, cls)).toBeGreaterThan(volume(policy, cls) + 0.01)
    },
  )
})
