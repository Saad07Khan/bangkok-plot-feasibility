// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { Select } from './Select'

const options = [
  { value: 'house', label: 'Detached house' },
  { value: 'condo', label: 'Condominium' },
]

describe('Select', () => {
  it('shows the selected option and reports changes', () => {
    const onChange = vi.fn()
    render(<Select label="Building type" options={options} value="house" onChange={onChange} />)
    const select = screen.getByRole('combobox', { name: 'Building type' }) as HTMLSelectElement
    expect(select.value).toBe('house')
    fireEvent.change(select, { target: { value: 'condo' } })
    expect(onChange).toHaveBeenCalledWith('condo')
  })
})
