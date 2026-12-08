// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { AssessmentPanel } from './AssessmentPanel'
import { fixtureStore } from './fixtureStore'

afterEach(cleanup)

it('keeps the status above four tabs, counting items to review', () => {
  render(
    <AssessmentPanel
      store={fixtureStore()}
      tab="checks"
      onTabChange={vi.fn()}
      onReveal={vi.fn()}
    />,
  )
  const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent)
  expect(tabs).toEqual(['Checks', 'Review (3)', 'Rules', 'How to use'])
  expect(screen.getByTestId('status-row').closest('[role=tabpanel]')).toBeNull()
  expect(screen.getByRole('tabpanel').textContent).toContain('Checks')
})
