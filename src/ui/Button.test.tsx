// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { Button } from './Button'

describe('Button', () => {
  it('is primary by default and fires onClick', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Run check</Button>)
    const button = screen.getByRole('button', { name: 'Run check' })
    expect(button.dataset.variant).toBe('primary')
    expect(button.getAttribute('type')).toBe('button')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('renders the secondary variant', () => {
    render(<Button variant="secondary">Reset</Button>)
    expect(screen.getByRole('button', { name: 'Reset' }).dataset.variant).toBe('secondary')
  })

  it('does not fire when disabled', () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClick).not.toHaveBeenCalled()
  })
})
