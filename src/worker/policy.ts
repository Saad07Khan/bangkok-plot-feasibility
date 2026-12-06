import { loadRules, ruleNumber } from '../rules/rules'
import type { Rule } from '../rules/rules'
import type { GeometryPolicy } from '../geometry/setbacks'

export function policyFor(rules: readonly Rule[] = loadRules()): GeometryPolicy {
  const n = (id: string, key: string) => ruleNumber(rules, id, key)
  return {
    narrowBelowM: n('road-narrow', 'widthBelowM'),
    narrowCentreM: n('road-narrow', 'centreM'),
    tierStoreysOver: n('bangkok-road', 'storeysOver'),
    tierHeightOverM: n('bangkok-road', 'heightOverM'),
    roadUnderM: n('road-under-10', 'widthBelowM'),
    roadThroughM: n('road-10-20', 'widthThroughM'),
    roadCentreM: n('road-under-10', 'centreM'),
    roadRatio: n('road-10-20', 'ratio'),
    roadWideM: n('road-over-20', 'distanceM'),
    sideHeightM: n('bangkok-side', 'heightThroughM'),
    sideStoreys: n('bangkok-side', 'storeysThrough'),
    sideLowM: n('bangkok-side', 'lowM'),
    sideUpperM: n('bangkok-side', 'upperM'),
    clearHeightM: n('clear-space', 'heightThroughM'),
    clearLowM: n('clear-space', 'lowM'),
    clearUpperM: n('clear-space', 'upperM'),
    specialSetbackM: n('high-rise-setback', 'distanceM'),
    heightFactor: n('height-road', 'factor'),
    far: Math.min(n('far', 'ratio'), n('national-far', 'ratio')),
    highRiseM: n('high-rise', 'heightM'),
    largeM2: n('large-building', 'areaM2'),
    largeHeightM: n('large-building', 'heightM'),
    largeHeightM2: n('large-building', 'heightAreaM2'),
    extraLargeM2: n('extra-large', 'areaM2'),
    landOpenRatio: n('bangkok-open-space', 'ratio'),
    specialLandOpenRatio: n('high-rise-open-space', 'ratio'),
    floorOpenRatio: n('open-space-floor', 'ratio'),
    gfaOpenRatio: n('osr', 'ratio'),
  }
}
