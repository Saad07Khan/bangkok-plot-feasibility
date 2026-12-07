// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { Slider } from './Slider'

describe('Slider', () => {
  it('shows the current value with unit and reports numbers', () => {
    const onChange = vi.fn()
    render(
      <Slider label="Floors" min={1} max={8} step={1} value={4} unit="fl" onChange={onChange} />,
    )
    const slider = screen.getByRole('slider', { name: 'Floors' }) as HTMLInputElement
    expect(slider.value).toBe('4')
    expect(screen.getByText('4 fl')).toBeTruthy()
    fireEvent.change(slider, { target: { value: '6' } })
    expect(onChange).toHaveBeenCalledWith(6)
  })
})

it('formats metre values with the shared unit precision', () => {
  render(<Slider label="Road" value={12} min={1} max={60} unit="m" onChange={() => {}} />)
  expect(screen.getByText('12.00 m')).toBeTruthy()
})
