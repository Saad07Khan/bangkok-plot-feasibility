// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { Tabs } from './Tabs'

afterEach(cleanup)

const tabs = [
  { id: 'checks', label: 'Checks', content: <p>Check rows</p> },
  { id: 'review', label: 'Review (2)', content: <p>Review rows</p> },
  { id: 'rules', label: 'Rules', content: <p>Rule rows</p> },
]

function Harness() {
  const [active, setActive] = useState('checks')
  return <Tabs label="Assessment" tabs={tabs} active={active} onChange={setActive} />
}

describe('Tabs', () => {
  it('links each tab to its panel and shows only the active one', () => {
    render(<Harness />)
    expect(screen.getByRole('tablist', { name: 'Assessment' })).toBeTruthy()
    const checks = screen.getByRole('tab', { name: 'Checks' })
    expect(checks.getAttribute('aria-selected')).toBe('true')
    const panel = document.getElementById(checks.getAttribute('aria-controls') ?? '')
    expect(panel?.getAttribute('role')).toBe('tabpanel')
    expect(panel?.getAttribute('aria-labelledby')).toBe(checks.id)
    expect(panel?.hidden).toBe(false)
    expect(
      screen.getByText('Rule rows', { selector: 'p' }).closest('[role=tabpanel]'),
    ).toHaveProperty('hidden', true)
  })

  it('keeps one tab in the tab order and moves with arrows, Home and End', () => {
    render(<Harness />)
    const [checks, review, rules] = screen.getAllByRole('tab')
    expect(checks?.tabIndex).toBe(0)
    expect(review?.tabIndex).toBe(-1)
    fireEvent.keyDown(checks!, { key: 'ArrowRight' })
    expect(review?.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(review)
    fireEvent.keyDown(review!, { key: 'End' })
    expect(document.activeElement).toBe(rules)
    fireEvent.keyDown(rules!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(checks)
    fireEvent.keyDown(checks!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(rules)
    fireEvent.keyDown(rules!, { key: 'Home' })
    expect(checks?.getAttribute('aria-selected')).toBe('true')
  })

  it('selects a tab on click', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('tab', { name: 'Rules' }))
    expect(screen.getByRole('tab', { name: 'Rules' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toBe('Rule rows')
  })
})
