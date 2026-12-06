// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { NumberField } from './NumberField'

describe('NumberField', () => {
  it('shows label, value and unit, and reports numbers', () => {
    const onChange = vi.fn()
    render(<NumberField label="Road width" unit="m" value={12} onChange={onChange} />)
    const input = screen.getByRole('spinbutton', { name: 'Road width' }) as HTMLInputElement
    expect(input.value).toBe('12')
    expect(screen.getByText('m')).toBeTruthy()
    fireEvent.change(input, { target: { value: '16.5' } })
    expect(onChange).toHaveBeenCalledWith(16.5)
  })

  it('reports null when emptied', () => {
    const onChange = vi.fn()
    render(<NumberField label="Road width" value={12} onChange={onChange} />)
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } })
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('links the error message to the input', () => {
    render(<NumberField label="Road width" value={0} onChange={() => {}} error="Must be above 0" />)
    const input = screen.getByRole('spinbutton', { name: 'Road width' })
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByText('Must be above 0').id)
  })
})
