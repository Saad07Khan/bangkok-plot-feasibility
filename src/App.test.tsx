// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

const view = vi.hoisted(() => ({
  props: undefined as
    { mode?: string; onValidation(reason: string | null): void; onFinish?(): void } | undefined,
}))
vi.mock('./map/MapView', () => ({
  MapView: (props: NonNullable<typeof view.props>) => {
    view.props = props
    return <div data-testid="map-view" data-mode={props.mode} />
  },
}))
vi.mock('./render/attach', () => ({ attachRenderLayer: vi.fn() }))

afterEach(cleanup)

describe('App', () => {
  it('renders the app shell with its title and the map', () => {
    render(<App />)
    const main = screen.getByRole('main')
    const navbar = screen
      .getByRole('heading', { name: 'Bangkok Plot Feasibility' })
      .closest('header')
    expect(navbar?.contains(main)).toBe(false)
    expect(navbar?.parentElement?.contains(main)).toBe(true)
    const logo = navbar?.querySelector('svg[data-logo]')
    expect(logo?.getAttribute('aria-hidden')).toBe('true')
    expect(within(main).getByTestId('map-view')).toBeTruthy()
  })

  it('starts in drawing mode and switches to editing once a plot is finished', () => {
    render(<App />)
    expect(screen.getByTestId('map-view').dataset.mode).toBe('polygon')
    act(() => view.props?.onFinish?.())
    expect(screen.getByTestId('map-view').dataset.mode).toBe('select')
    expect(screen.getByText(/click an edge/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Draw a new plot' }))
    expect(screen.getByTestId('map-view').dataset.mode).toBe('polygon')
  })

  it('shows why a drawn plot was rejected, and clears it', () => {
    render(<App />)
    act(() => view.props?.onValidation('The plot edges cross each other.'))
    expect(screen.getByRole('alert').textContent).toContain('cross')
    act(() => view.props?.onValidation(null))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
