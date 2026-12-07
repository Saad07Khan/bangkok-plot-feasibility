// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { StatusPanel } from './StatusPanel'
import { fixtureDesign, fixtureStore } from './fixtureStore'

afterEach(cleanup)

it('names failures with the engine amount and requests the matching check', () => {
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
  const onReveal = vi.fn()
  render(<StatusPanel store={store} onReveal={onReveal} />)
  fireEvent.click(screen.getByRole('button', { name: /Floor area ratio.*220.00 m² over/ }))
  expect(onReveal).toHaveBeenCalledWith(design.id, 'far')
  expect(store.getState().selectedCheckId).toBe('far')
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
