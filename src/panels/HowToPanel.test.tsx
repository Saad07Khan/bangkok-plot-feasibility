// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { HowToPanel } from './HowToPanel'

afterEach(cleanup)

it('lists the steps in order, each with its number in a circle', () => {
  render(<HowToPanel />)
  expect(screen.getByRole('heading', { name: 'How to use' })).toBeTruthy()
  const steps = within(screen.getByRole('list')).getAllByRole('listitem')
  expect(steps.map((step) => step.querySelector('[data-step]')?.textContent)).toEqual([
    '1',
    '2',
    '3',
    '4',
  ])
  expect(steps[0]?.textContent).toContain('Draw your plot')
  expect(steps[1]?.textContent).toContain('Mark the road')
})
