// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { DesignPanel } from './DesignPanel'
import { fixtureStore } from './fixtureStore'

afterEach(cleanup)
it('prefills generated controls, keeps units and per-concept edits, and resets', () => {
  const store = fixtureStore()
  render(<DesignPanel store={store} />)
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('8')
  expect(screen.getByRole('slider', { name: 'Floor height' }).getAttribute('value')).toBe('3')
  expect(screen.getByRole('slider', { name: 'Coverage' }).getAttribute('value')).toBe('53.2')
  fireEvent.change(screen.getByRole('slider', { name: 'Floors' }), { target: { value: '50' } })
  expect(store.getState().overridesByConcept['plot-a-condo']).toEqual({ floorCount: 50 })
  act(() => store.getState().selectDesign('plot-a-low-rise'))
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('7')
  act(() => store.getState().selectDesign('plot-a-condo'))
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('50')
  fireEvent.click(screen.getByRole('button', { name: 'Reset to generated' }))
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('8')
})
