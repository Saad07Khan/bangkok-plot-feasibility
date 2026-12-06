// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appStore } from '../state/store'
import { DrawingToolbar } from './DrawingToolbar'

beforeEach(() => appStore.setState({ plot: null, pastPlots: [], futurePlots: [] }))
afterEach(cleanup)

it('offers only area tools, marks the active mode, and disables unavailable actions', () => {
  const onModeChange = vi.fn()
  render(<DrawingToolbar mode="polygon" onModeChange={onModeChange} />)
  const buttons = screen.getAllByRole('button')
  expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
    'Undo',
    'Redo',
    'Delete plot',
    'Select',
    'Polygon',
    'Rectangle',
    'Circle',
    'Freehand',
  ])
  expect(screen.getByRole('button', { name: 'Polygon' }).getAttribute('aria-pressed')).toBe('true')
  for (const name of ['Undo', 'Redo', 'Delete plot', 'Select'])
    expect(screen.getByRole('button', { name }).hasAttribute('disabled')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Rectangle' }))
  expect(onModeChange).toHaveBeenCalledWith('rectangle')
})

it('deletes and restores a plot through enabled history controls', () => {
  const onModeChange = vi.fn()
  render(<DrawingToolbar mode="select" onModeChange={onModeChange} />)
  act(() =>
    appStore.getState().commitPlot({
      ring: [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
      roads: [{ key: 'a', widthM: 12 }],
    }),
  )
  expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('disabled')).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Delete plot' }))
  expect(appStore.getState().plot).toBeNull()
  expect(onModeChange).toHaveBeenCalledWith('polygon')
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(appStore.getState().plot?.roads).toEqual([{ key: 'a', widthM: 12 }])
  fireEvent.click(screen.getByRole('button', { name: 'Redo' }))
  expect(appStore.getState().plot).toBeNull()
})
