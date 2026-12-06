// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { InfoTip } from './InfoTip'

afterEach(cleanup)

describe('InfoTip', () => {
  it('names the button and describes it with the tip text', () => {
    render(<InfoTip label="About open space">At least 30% of the land stays open.</InfoTip>)
    const button = screen.getByRole('button', { name: 'About open space' })
    const tip = screen.getByRole('tooltip')
    expect(tip.textContent).toBe('At least 30% of the land stays open.')
    expect(button.getAttribute('aria-describedby')).toBe(tip.id)
  })
})
