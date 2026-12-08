// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { StatusPanel } from './StatusPanel'
import { fixtureDesign, fixtureStore } from './fixtureStore'

afterEach(cleanup)

it('shows only the counts, not each failure', () => {
  const design = fixtureDesign(0)
  const store = fixtureStore([
    {
      ...design,
      checks: design.checks.map((check) =>
        check.id === 'far'
          ? {
              ...check,
              status: 'fail',
              failureSummary: '220.00 m² over',
              numericGap: '220.00 m² over',
            }
          : check,
      ),
    },
  ])
  render(<StatusPanel store={store} />)
  expect(screen.getByText(/calculated check/)).toBeTruthy()
  expect(screen.queryByText(/220.00 m² over/)).toBeNull()
})

it('keeps invalid and stale-result messages ahead of failure links', () => {
  const store = fixtureStore()
  store.setState({
    result: { id: 2, kind: 'invalid', issues: ['self-intersecting'] },
    engineError: 'Worker unavailable',
  })
  render(<StatusPanel store={store} />)
  expect(screen.getByRole('alert').textContent).toContain('Worker unavailable')
  expect(screen.queryByRole('button')).toBeNull()
})
