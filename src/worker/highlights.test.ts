import { expect, it } from 'vitest'
import { fixtureInput } from '../geometry/test-plots'
import { run } from './engine'

it('keeps selected FAR and road-height failure masks distinct without changing attempted floors', () => {
  const result = run({
    id: 1,
    plot: fixtureInput(0),
    buildingType: 'condo',
    selectedDesignId: 'low-rise',
    overrides: { floorCount: 30, coverage: 1 },
  })
  if (result.kind !== 'ok') throw new Error('Invalid fixture')
  const highlights = result.meshes.checkHighlights?.[0]
  expect(highlights?.far?.outside.positions.length).toBeGreaterThan(0)
  expect(highlights?.['height-road']?.outside.positions.length).toBeGreaterThan(0)
  expect(highlights?.far?.outside.positions).not.toEqual(
    highlights?.['height-road']?.outside.positions,
  )
  expect(result.designs[0]?.metrics.floorCount).toBe(30)
})

it('uses a footprint outline for missing open space and gives unknown rules no red geometry', () => {
  const result = run({
    id: 1,
    plot: fixtureInput(0),
    buildingType: 'condo',
    selectedDesignId: 'low-rise',
    overrides: { floorCount: 100, coverage: 1 },
  })
  if (result.kind !== 'ok') throw new Error('Invalid fixture')
  const design = result.designs[0]!
  const open = design.checks.find((check) => check.id === 'osr')!
  expect(open.visual).toEqual({ kind: 'footprint' })
  expect(open.numeric?.actual).toBe(design.metrics.openSpaceM2)
  const mesh = result.meshes.checkHighlights?.[0]?.osr?.outside
  expect(mesh?.indices.length).toBe(0)
  expect(mesh?.edges.length).toBeGreaterThan(0)
  expect(result.meshes.checkHighlights?.[0]?.['fire-road']).toBeUndefined()
  expect(design.checks.find((check) => check.id === 'fire-road')?.visual).toBeUndefined()
})
