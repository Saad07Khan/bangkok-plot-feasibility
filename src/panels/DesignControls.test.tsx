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

it('writes each control in engine units without waiting for a result', () => {
  const store = fixtureStore()
  render(<DesignPanel store={store} />)
  fireEvent.change(screen.getByRole('slider', { name: 'Floor height' }), {
    target: { value: '4.5' },
  })
  fireEvent.change(screen.getByRole('slider', { name: 'Footprint inset' }), {
    target: { value: '10' },
  })
  fireEvent.change(screen.getByRole('slider', { name: 'Coverage' }), { target: { value: '60' } })
  expect(store.getState().overridesByConcept['plot-a-condo']).toEqual({
    floorHeightM: 4.5,
    footprintInsetM: 10,
    coverage: 0.6,
  })
  expect(screen.getByText('4.50 m')).toBeTruthy()
  expect(screen.getByText('10.00 m')).toBeTruthy()
  expect(screen.getByText('60 %')).toBeTruthy()
  expect(
    Number(screen.getByRole('slider', { name: 'Floors' }).getAttribute('max')),
  ).toBeGreaterThan(8)
  expect(
    Number(screen.getByRole('slider', { name: 'Footprint inset' }).getAttribute('max')),
  ).toBeGreaterThan(Math.sqrt(2000))
})
