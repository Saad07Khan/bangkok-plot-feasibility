// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { fixtureDesign, fixtureStore } from './fixtureStore'
import { UnassessedPanel } from './UnassessedPanel'

afterEach(cleanup)

it('separates missing evidence and tells the user where to obtain it without confirming a pass', () => {
  const design = fixtureDesign(0)
  const base = design.checks[0]
  if (!base) throw new Error('Missing check')
  render(
    <UnassessedPanel
      store={fixtureStore([
        {
          ...design,
          checks: ['road-continuation', 'permeable', 'fire-road'].map((id) => ({
            ...base,
            id,
            status: 'warn',
          })),
        },
      ])}
    />,
  )
  expect(screen.getByText('Cannot assess with current inputs')).toBeTruthy()
  for (const row of screen.getAllByRole('button', { expanded: false })) fireEvent.click(row)
  expect(screen.getByText(/official road and right-of-way records/)).toBeTruthy()
  expect(screen.getByText(/landscape and drainage plan/)).toBeTruthy()
  expect(screen.getByText(/architect or fire professional/)).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(screen.getAllByRole('link').length).toBeGreaterThan(0)
})

it('does not treat classification information or excluded rules as unknown', () => {
  const design = fixtureDesign(0)
  const check = design.checks[0]
  if (!check) throw new Error('Missing check')
  const { container } = render(
    <UnassessedPanel
      store={fixtureStore([
        {
          ...design,
          checks: [
            { ...check, status: 'info', category: 'classification' },
            { ...check, id: 'excluded', status: 'warn', notApplicableReason: 'Does not apply' },
          ],
        },
      ])}
    />,
  )
  expect(container.textContent).toBe('')
})
