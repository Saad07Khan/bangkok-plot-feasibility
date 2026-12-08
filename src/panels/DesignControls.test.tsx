// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { selectDesignOverrides } from '../state/store'
import { DesignPanel } from './DesignPanel'
import { fixtureResult } from './fixtureResult'
import { fixtureStore } from './fixtureStore'

afterEach(cleanup)
it('prefills generated controls, keeps units and per-concept edits, and resets', () => {
  const store = fixtureStore()
  render(<DesignPanel store={store} />)
  const reset = () => screen.getByRole('button', { name: 'Reset design' })
  expect(reset().hasAttribute('disabled')).toBe(true)
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('8')
  expect(screen.getByRole('slider', { name: 'Floor height' }).getAttribute('value')).toBe('3')
  expect(screen.getByRole('slider', { name: 'Coverage' }).getAttribute('value')).toBe('53.2')
  fireEvent.change(screen.getByRole('slider', { name: 'Floors' }), { target: { value: '50' } })
  expect(selectDesignOverrides(store.getState(), 'plot-a-condo')).toEqual({ floorCount: 50 })
  act(() => store.getState().selectDesign('plot-a-low-rise'))
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('7')
  act(() => store.getState().selectDesign('plot-a-condo'))
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('50')
  expect(reset().hasAttribute('disabled')).toBe(false)
  fireEvent.click(reset())
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('8')
  expect(reset().hasAttribute('disabled')).toBe(true)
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
  expect(selectDesignOverrides(store.getState(), 'plot-a-condo')).toEqual({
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

it('shows house defaults for a shared concept id and restores condo adjustments on switching back', () => {
  const store = fixtureStore()
  render(<DesignPanel store={store} />)
  fireEvent.change(screen.getByRole('slider', { name: 'Floors' }), { target: { value: '50' } })
  act(() => {
    store.getState().setBuildingType('house')
    store.setState({
      result: {
        ...fixtureResult,
        designs: fixtureResult.designs.map((design) => ({
          ...design,
          floors: design.floors.slice(0, 2),
          metrics: { ...design.metrics, floorCount: 2 },
        })),
      },
    })
  })
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('2')
  fireEvent.change(screen.getByRole('slider', { name: 'Floors' }), { target: { value: '3' } })
  act(() => {
    store.getState().setBuildingType('condo')
    store.setState({ result: fixtureResult })
  })
  expect(screen.getByRole('slider', { name: 'Floors' }).getAttribute('value')).toBe('50')
})
