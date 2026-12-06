// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { KitPage } from './KitPage'

describe('KitPage', () => {
  it('shows every component section', () => {
    render(<KitPage />)
    for (const name of [
      'Buttons',
      'Cards',
      'Inputs',
      'Status',
      'Numbers',
      'Rules',
      'Alerts',
      'Type',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeTruthy()
    }
  })

  it('follows the copy rules: no em dashes, no numbered labels', () => {
    const { container } = render(<KitPage />)
    const text = container.textContent ?? ''
    expect(text).not.toContain('—')
    expect(text).not.toMatch(/\b0\d\b/)
  })
})
