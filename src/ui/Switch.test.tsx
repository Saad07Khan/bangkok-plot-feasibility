// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { Switch } from './Switch'

describe('Switch', () => {
  it('is a labelled switch that reports the new state', () => {
    const onChange = vi.fn()
    render(<Switch label="Show envelope" checked={false} onChange={onChange} />)
    const toggle = screen.getByRole('switch', { name: 'Show envelope' }) as HTMLInputElement
    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)
    expect(onChange).toHaveBeenCalledWith(true)
  })
})
