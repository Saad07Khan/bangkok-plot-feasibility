import { fixtureDesign } from './fixtureStore'
import { failureExplanation } from './failureExplanation'

const check = fixtureDesign(0).checks[0]
if (!check) throw new Error('Missing check')

it('uses original numbers to explain the road height shortfall and an actionable change', () => {
  const text = failureExplanation({
    ...check,
    id: 'height-road',
    status: 'fail',
    numeric: { actual: 33.2, limit: 30, minimum: false, unit: 'm' },
  })
  expect(text).toContain('3.20 m too tall')
  expect(text).toContain('Lower')
})

it('explains open land separately from a wall distance or FAR budget', () => {
  expect(
    failureExplanation({
      ...check,
      id: 'osr',
      status: 'fail',
      numeric: { actual: 40, limit: 60, minimum: true, unit: 'm² (GFA basis)' },
    }),
  ).toContain('20.00 m² too little open land')
  expect(
    failureExplanation({
      ...check,
      id: 'high-rise-setback',
      category: 'setbacks',
      status: 'fail',
      numeric: { actual: 4, limit: 6, minimum: true, unit: 'm' },
    }),
  ).toContain('2.00 m too close')
})

it('keeps compound access explanations from the engine without interpreting formatted values', () => {
  const explanation = 'The public road is too narrow for this design.'
  expect(failureExplanation({ ...check, id: 'road-access', status: 'fail', explanation })).toMatch(
    new RegExp(`^${explanation.replace('.', '\\.')} Or lower the tower`),
  )
  expect(failureExplanation({ ...check, status: 'pass' })).toBeUndefined()
})

it('retains a compound road shortfall and computed advice', () => {
  const text = failureExplanation({
    ...check,
    id: 'road-access',
    status: 'fail',
    explanation: 'The public road is too narrow.',
    suggestion: 'Verify the official right of way.',
    numeric: { actual: 8, limit: 10, minimum: true, unit: 'm road width' },
  })
  expect(text).toContain('2.00 m short of the required road width')
  expect(text).toContain('Verify the official right of way.')
})
