// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { Stat, Stats } from './Stat'

describe('Stat', () => {
  it('pairs the label with its value and unit', () => {
    render(<Stat label="Floor area" value="2,480" unit="m²" />)
    const term = screen.getByText('Floor area')
    expect(term.tagName).toBe('DT')
    expect(term.nextElementSibling?.textContent).toBe('2,480 m²')
  })

  it('shows a note when given', () => {
    render(<Stat label="FAR" value="4.8" note="of 5.0" />)
    expect(screen.getByText('of 5.0')).toBeTruthy()
  })
})

describe('Stats', () => {
  it('wraps stats in a description list', () => {
    const { container } = render(
      <Stats>
        <Stat label="FAR" value="4.2" />
      </Stats>,
    )
    expect(container.querySelector('dl > div dt')?.textContent).toBe('FAR')
  })
})

describe('Stat icon', () => {
  it('puts the icon in a round badge', () => {
    const { container } = render(<Stat label="Floors" value="8" icon={<svg data-testid="i" />} />)
    const badge = container.querySelector('[data-icon-badge]')
    expect(badge?.querySelector('svg')).toBeTruthy()
  })

  it('has no badge without an icon', () => {
    const { container } = render(<Stat label="Floors" value="8" />)
    expect(container.querySelector('[data-icon-badge]')).toBeNull()
  })
})
