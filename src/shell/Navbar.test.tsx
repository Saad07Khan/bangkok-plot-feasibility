// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { Navbar } from './Navbar'

afterEach(cleanup)

const props = () => ({
  dockOpen: true,
  panelOpen: false,
  dockId: 'dock',
  panelId: 'panel',
  onToggleDock: vi.fn(),
  onTogglePanel: vi.fn(),
  onHelp: vi.fn(),
})

describe('Navbar', () => {
  it('shows the logo and title in a banner', () => {
    render(<Navbar {...props()} />)
    const banner = screen.getByRole('banner')
    expect(banner.querySelector('svg[data-logo]')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Bangkok Plot Feasibility' })).toBeTruthy()
  })

  it('toggles the dock and panel and says which region each controls', () => {
    const p = props()
    render(<Navbar {...p} />)
    const dock = screen.getByRole('button', { name: 'Bottom panel' })
    expect(dock.getAttribute('aria-expanded')).toBe('true')
    expect(dock.getAttribute('aria-controls')).toBe('dock')
    fireEvent.click(dock)
    expect(p.onToggleDock).toHaveBeenCalledOnce()
    const panel = screen.getByRole('button', { name: 'Regulatory assessment' })
    expect(panel.getAttribute('aria-expanded')).toBe('false')
    expect(panel.getAttribute('aria-controls')).toBe('panel')
    fireEvent.click(panel)
    expect(p.onTogglePanel).toHaveBeenCalledOnce()
  })

  it('opens help', () => {
    const p = props()
    render(<Navbar {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'How to use' }))
    expect(p.onHelp).toHaveBeenCalledOnce()
  })

  it('enters full screen on the whole page', () => {
    const request = vi.fn(() => Promise.resolve())
    document.documentElement.requestFullscreen = request
    render(<Navbar {...props()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(request).toHaveBeenCalledOnce()
  })
})
