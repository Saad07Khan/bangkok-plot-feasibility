// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appStore } from '../state/store'
import { attachDrawingShortcuts } from './shortcuts'

let detach: (() => void) | undefined
beforeEach(() => appStore.setState({ plot: null, pastPlots: [], futurePlots: [] }))
afterEach(() => {
  detach?.()
  document.body.innerHTML = ''
})
const key = (key: string, options: KeyboardEventInit = {}, target: EventTarget = document) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  target.dispatchEvent(event)
  return event
}

it('handles platform undo, redo and text-field guards, and removes its listener', () => {
  const cancel = vi.fn()
  detach = attachDrawingShortcuts({ cancel, canDelete: () => true, delete: vi.fn() })
  appStore.getState().commitPlot({
    ring: [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
    roads: [],
  })
  key('z', { metaKey: true })
  expect(appStore.getState().plot).toBeNull()
  key('z', { metaKey: true, shiftKey: true })
  expect(appStore.getState().plot).not.toBeNull()
  key('z', { ctrlKey: true })
  key('y', { ctrlKey: true })
  expect(appStore.getState().plot).not.toBeNull()
  key('z', { ctrlKey: true })
  key('Z', { ctrlKey: true, shiftKey: true })
  expect(appStore.getState().plot).not.toBeNull()
  for (const tag of ['input', 'textarea', 'select', 'div']) {
    const field = document.createElement(tag)
    if (tag === 'div') field.setAttribute('contenteditable', 'true')
    document.body.append(field)
    expect(key('z', { ctrlKey: true }, field).defaultPrevented).toBe(false)
    expect(appStore.getState().plot).not.toBeNull()
  }
  detach()
  key('z', { ctrlKey: true })
  expect(appStore.getState().plot).not.toBeNull()
  expect(cancel).toHaveBeenCalledTimes(6)
})

it('deletes only a selected plot outside editable controls and cancels on Escape', () => {
  let selected = false
  const remove = vi.fn(),
    cancel = vi.fn()
  detach = attachDrawingShortcuts({ cancel, canDelete: () => selected, delete: remove })
  key('Delete')
  expect(remove).not.toHaveBeenCalled()
  selected = true
  expect(key('Delete').defaultPrevented).toBe(true)
  expect(key('Backspace').defaultPrevented).toBe(true)
  const field = document.createElement('input')
  document.body.append(field)
  key('Backspace', {}, field)
  expect(remove).toHaveBeenCalledTimes(2)
  key('Escape')
  expect(cancel).toHaveBeenCalledOnce()
})
