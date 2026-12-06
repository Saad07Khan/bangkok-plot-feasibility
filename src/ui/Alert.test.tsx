// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { Alert } from './Alert'

describe('Alert', () => {
  it('announces errors as alerts', () => {
    render(
      <Alert tone="error" title="Plot crosses itself">
        Redraw the outline.
      </Alert>,
    )
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Plot crosses itself')
    expect(alert.textContent).toContain('Redraw the outline.')
  })

  it('uses a polite status for info', () => {
    render(<Alert tone="info" title="Rules updated" />)
    expect(screen.getByRole('status').textContent).toContain('Rules updated')
  })

  it('leads with a tone icon', () => {
    const { container } = render(<Alert tone="error" title="Plot crosses itself" />)
    expect(container.querySelector('[data-icon="warning"] svg')).not.toBeNull()
  })

  it('shows an info icon for info', () => {
    const { container } = render(<Alert tone="info" title="Rules updated" />)
    expect(container.querySelector('[data-icon="info"] svg')).not.toBeNull()
  })
})
