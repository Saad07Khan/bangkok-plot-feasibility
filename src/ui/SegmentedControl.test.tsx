// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { SegmentedControl } from './SegmentedControl'

const options = [
  { value: 'tower', label: 'Tower' },
  { value: 'podium', label: 'Podium' },
]

describe('SegmentedControl', () => {
  it('is a labelled radio group with the value checked', () => {
    render(<SegmentedControl label="Design" options={options} value="tower" onChange={() => {}} />)
    expect(screen.getByRole('radiogroup', { name: 'Design' })).toBeTruthy()
    expect((screen.getByRole('radio', { name: 'Tower' }) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('radio', { name: 'Podium' }) as HTMLInputElement).checked).toBe(false)
  })

  it('reports the picked value', () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Design" options={options} value="tower" onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Podium' }))
    expect(onChange).toHaveBeenCalledWith('podium')
  })
})
