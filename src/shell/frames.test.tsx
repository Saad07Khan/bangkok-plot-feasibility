// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { Dock } from './Dock'
import { SidePanel } from './SidePanel'

afterEach(cleanup)

it.each([
  ['Dock', Dock, 'Plot and building'],
  ['SidePanel', SidePanel, 'Regulatory assessment'],
] as const)(
  '%s hides its content when collapsed and toggles from its header',
  (_n, Frame, name) => {
    const onToggle = vi.fn()
    const view = render(
      <Frame id="frame" open onToggle={onToggle}>
        <p>Content</p>
      </Frame>,
    )
    const toggle = screen.getByRole('button', { name })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(toggle)
    expect(onToggle).toHaveBeenCalledOnce()
    view.rerender(
      <Frame id="frame" open={false} onToggle={onToggle}>
        <p>Content</p>
      </Frame>,
    )
    expect(screen.getByText('Content').closest('[hidden]')).toBeTruthy()
  },
)
