// @vitest-environment jsdom
import { plotFixtures } from '../fixtures/plots'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { act } from '@testing-library/react'
import { createAppStore } from '../state/store'
import { HowToSteps, SampleSelect } from './HowToPanel'

afterEach(cleanup)

it('lists the steps in order, each with its number in a circle', () => {
  render(<HowToSteps />)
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

it('offers all six samples and passes the selected fixture to the map action', () => {
  const onSample = vi.fn()
  render(<SampleSelect onSample={onSample} />)
  const select = screen.getByRole('combobox', { name: 'Try a sample' })
  expect(within(select).getAllByRole('option')).toHaveLength(7)
  for (const fixture of plotFixtures) {
    fireEvent.change(select, { target: { value: fixture.id } })
    expect(onSample).toHaveBeenLastCalledWith(fixture)
  }
})

it('shows the loaded sample and clears it when provenance clears', () => {
  const store = createAppStore()
  store.setState({ sampleId: 'A' })
  render(<SampleSelect store={store} />)
  const select = screen.getByRole('combobox', { name: 'Try a sample' })
  expect(select).toHaveProperty('value', 'A')
  act(() => store.setState({ sampleId: null }))
  expect(select).toHaveProperty('value', '')
})
