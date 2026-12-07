// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { InfoTip } from './InfoTip'

afterEach(cleanup)

it('opens a portal tooltip from keyboard focus, describes the button and dismisses with Escape', () => {
  const { container } = render(<InfoTip label="About open space">Keep land open.</InfoTip>)
  const button = screen.getByRole('button', { name: 'About open space' })
  fireEvent.focus(button)
  const tip = screen.getByRole('tooltip')
  expect(button.getAttribute('aria-describedby')).toBe(tip.id)
  expect(container.contains(tip)).toBe(false)
  expect(tip.hidden).toBe(false)
  fireEvent.keyDown(button, { key: 'Escape' })
  expect(tip.hidden).toBe(true)
})

it('keeps the tip open while the pointer moves into it and closes after leaving', () => {
  vi.useFakeTimers()
  render(<InfoTip label="About height">Height explanation.</InfoTip>)
  const button = screen.getByRole('button', { name: 'About height' })
  fireEvent.mouseEnter(button)
  const tip = screen.getByRole('tooltip')
  fireEvent.mouseLeave(button)
  fireEvent.mouseEnter(tip)
  act(() => vi.runAllTimers())
  expect(tip.hidden).toBe(false)
  fireEvent.mouseLeave(tip)
  act(() => vi.runAllTimers())
  expect(tip.hidden).toBe(true)
  vi.useRealTimers()
})

it('shifts and flips at viewport edges and updates on scrolling', () => {
  render(<InfoTip label="About height">Height explanation.</InfoTip>)
  const button = screen.getByRole('button', { name: 'About height' })
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
    left: 1000,
    right: 1032,
    top: 750,
    bottom: 782,
    width: 32,
    height: 32,
    x: 1000,
    y: 750,
    toJSON() {},
  })
  fireEvent.focus(button)
  const tip = screen.getByRole('tooltip')
  vi.spyOn(tip, 'getBoundingClientRect').mockReturnValue({
    width: 300,
    height: 120,
    left: 0,
    right: 300,
    top: 0,
    bottom: 120,
    x: 0,
    y: 0,
    toJSON() {},
  })
  fireEvent.scroll(window)
  expect(Number.parseFloat(tip.style.left)).toBeLessThanOrEqual(window.innerWidth - 300)
  expect(Number.parseFloat(tip.style.top)).toBeLessThan(750)
})
