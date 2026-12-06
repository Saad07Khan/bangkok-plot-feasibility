import { describe, expect, it } from 'vitest'
import data from './not-evaluated-y10.json'
import { applicableNotices, loadNotices } from './not-evaluated'
import type { SiteFacts } from './not-evaluated'

const base: SiteFacts = {
  buildingType: 'condo',
  roadCount: 1,
  anyHighRise: false,
  anySpecial: false,
  maxGfaM2: 0,
}
const ids = (facts: SiteFacts) =>
  applicableNotices(loadNotices().notEvaluated, facts).map((n) => n.id)
const eiaAreaM2 = data.notEvaluated.find((n) => n.id === 'eia')?.numbers.usableAreaM2 ?? NaN

describe('rules that apply but are not modelled', () => {
  it('parses every entry with a plain reason and an unverified source', () => {
    const notices = loadNotices()
    expect(notices.notEvaluated.map((n) => n.id)).toEqual([
      'parking',
      'eia',
      'aviation',
      'waterway-setback',
      'corner-chamfer',
      'rooftop-evacuation',
      'fire-provisions',
      'far-bonus',
    ])
    for (const notice of [...notices.notEvaluated, ...notices.reviewChecks]) {
      expect(notice.reason).toBeTruthy()
      expect(notice.source.status).toBe('UNVERIFIED')
      expect(notice.source.url).toMatch(/^https:/)
      expect(notice.source.clause).toBeTruthy()
    }
    expect(notices.reviewChecks.map((n) => n.id)).toEqual(['corner-height'])
  })
  it('lists only what applies to the site and its designs', () => {
    expect(ids(base)).toEqual(['parking', 'aviation', 'waterway-setback', 'far-bonus'])
    expect(ids({ ...base, roadCount: 2 })).toContain('corner-chamfer')
    expect(ids({ ...base, anySpecial: true })).toContain('fire-provisions')
    expect(ids({ ...base, anySpecial: true })).not.toContain('rooftop-evacuation')
    expect(ids({ ...base, anyHighRise: true, anySpecial: true })).toContain('rooftop-evacuation')
    expect(ids({ ...base, buildingType: 'house' })).not.toContain('parking')
  })
  it('lists the EIA once floor area reaches its threshold', () => {
    expect(ids({ ...base, maxGfaM2: eiaAreaM2 - 0.01 })).not.toContain('eia')
    expect(ids({ ...base, maxGfaM2: eiaAreaM2 })).toContain('eia')
    expect(ids({ ...base, buildingType: 'house', maxGfaM2: eiaAreaM2 })).not.toContain('eia')
  })
  it('rejects malformed entries at the boundary', () => {
    expect(() => loadNotices({})).toThrow(/not-evaluated/i)
    expect(() => loadNotices({ notEvaluated: [{ id: 'x' }], reviewChecks: [] })).toThrow()
    const first = data.notEvaluated[0]
    expect(() =>
      loadNotices({ notEvaluated: [{ ...first, applies: 'sometimes' }], reviewChecks: [] }),
    ).toThrow(/applies/i)
    expect(() =>
      loadNotices({
        notEvaluated: [{ ...first, source: { ...first?.source, url: 'http://x' } }],
        reviewChecks: [],
      }),
    ).toThrow(/source/i)
  })
})
