// @vitest-environment jsdom
import { vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { ConceptSwitcher, type ConceptOption } from './ConceptSwitcher'

afterEach(cleanup)

const options: readonly ConceptOption[] = [
  {
    id: 'tower',
    name: 'Tower',
    fits: true,
    note: null,
    stats: [
      { label: 'GFA', value: '8,512 m²' },
      { label: 'Floors', value: '8' },
    ],
  },
  {
    id: 'low',
    name: 'Low-rise',
    fits: false,
    note: 'Crosses the high-rise threshold at 23 m.',
    stats: [{ label: 'GFA', value: '6,000 m²' }],
  },
]

describe('ConceptSwitcher', () => {
  it('shows one card per concept with status, stats and note', () => {
    render(<ConceptSwitcher options={options} selectedId="tower" onSelect={() => {}} />)
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(2)
    const [tower, low] = cards
    if (!tower || !low) throw new Error('Missing cards')
    expect(within(tower).getByText('Fits')).toBeTruthy()
    expect(within(tower).getByText('8,512 m²')).toBeTruthy()
    expect(within(low).getByText('Does not fit')).toBeTruthy()
    expect(within(low).queryByText('Fits')).toBeNull()
    expect(within(low).getByText('Crosses the high-rise threshold at 23 m.')).toBeTruthy()
  })

  it('marks the selected card and selects another on click', () => {
    const onSelect = vi.fn()
    render(<ConceptSwitcher options={options} selectedId="tower" onSelect={onSelect} />)
    const tower = screen.getByRole('button', { name: 'Tower' })
    const low = screen.getByRole('button', { name: 'Low-rise' })
    expect(tower.getAttribute('aria-pressed')).toBe('true')
    expect(low.getAttribute('aria-pressed')).toBe('false')
    expect(tower.closest('li')?.getAttribute('data-selected')).toBe('true')
    fireEvent.click(low)
    expect(onSelect).toHaveBeenCalledWith('low')
  })
})
