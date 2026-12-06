// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { attachOrbit } from './orbit'

function setup(drawingOwnsDrag = false) {
  const canvas = document.createElement('canvas')
  const map = {
    getCanvas: () => canvas,
    getBearing: () => 10,
    getPitch: () => 40,
    jumpTo: vi.fn(),
    panBy: vi.fn(),
    dragRotate: { isEnabled: () => !drawingOwnsDrag },
  }
  const detach = attachOrbit(map)
  const mouse = (type: string, x: number, y: number, init: MouseEventInit = {}) =>
    (type === 'mousedown' ? canvas : window).dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, ...init }),
    )
  return { map, detach, mouse }
}

it('turns and tilts the view on a plain left drag', () => {
  const { map, mouse } = setup()
  mouse('mousedown', 100, 100)
  mouse('mousemove', 140, 80)
  expect(map.jumpTo).toHaveBeenLastCalledWith({ bearing: 30, pitch: 45 })
  mouse('mouseup', 140, 80)
  mouse('mousemove', 200, 80)
  expect(map.jumpTo).toHaveBeenCalledOnce()
})

it('moves the map on shift drag', () => {
  const { map, mouse } = setup()
  mouse('mousedown', 100, 100, { shiftKey: true })
  mouse('mousemove', 120, 90, { shiftKey: true })
  expect(map.panBy).toHaveBeenLastCalledWith([-20, 10], { duration: 0 })
  expect(map.jumpTo).not.toHaveBeenCalled()
})

it('leaves the drag to the drawing while it moves a corner, and ignores other buttons', () => {
  const drawing = setup(true)
  drawing.mouse('mousedown', 100, 100)
  drawing.mouse('mousemove', 140, 80)
  expect(drawing.map.jumpTo).not.toHaveBeenCalled()
  const right = setup()
  right.mouse('mousedown', 100, 100, { button: 2 })
  right.mouse('mousemove', 140, 80)
  expect(right.map.jumpTo).not.toHaveBeenCalled()
})

it('ignores small jitter so clicks still place corners, and detaches', () => {
  const { map, mouse, detach } = setup()
  mouse('mousedown', 100, 100)
  mouse('mousemove', 101, 101)
  expect(map.jumpTo).not.toHaveBeenCalled()
  mouse('mouseup', 101, 101)
  detach()
  mouse('mousedown', 100, 100)
  mouse('mousemove', 140, 80)
  expect(map.jumpTo).not.toHaveBeenCalled()
})
