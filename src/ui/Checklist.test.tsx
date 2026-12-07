// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { Checklist } from './Checklist'

afterEach(cleanup)

describe('Checklist', () => {
  it('lists each check with its status and detail', () => {
    render(
      <Checklist
        items={[
          { id: 'far', label: 'FAR', status: 'pass', detail: '4.8 of 5.0' },
          { id: 'height', label: 'Height', status: 'fail', detail: '3 m over' },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]!).getByText('Pass')).toBeTruthy()
    expect(within(items[1]!).getByText('Fail')).toBeTruthy()
    expect(within(items[1]!).getByText('3 m over')).toBeTruthy()
  })

  it('explains a check on its info button only when it has info', () => {
    render(
      <Checklist
        items={[
          { id: 'far', label: 'FAR', status: 'pass', info: 'Floor area up to 8 times the land.' },
          { id: 'height', label: 'Height', status: 'fail' },
        ]}
      />,
    )
    const button = screen.getByRole('button', { name: 'About FAR' })
    expect(button.getAttribute('aria-describedby')).toBeTruthy()
    fireEvent.focus(button)
    expect(screen.getByRole('tooltip').textContent).toBe('Floor area up to 8 times the land.')
    expect(screen.queryByRole('button', { name: 'About Height' })).toBeNull()
  })

  it('shows facts, a source link that opens a new tab and a suggestion line', () => {
    render(
      <Checklist
        items={[
          {
            id: 'far',
            label: 'Floor area ratio',
            status: 'fail',
            facts: [
              { label: 'Actual', value: '8.4' },
              { label: 'Required', value: '8:1' },
              { label: 'Margin', value: '800 m² over' },
            ],
            link: { label: 'CP13 ข้อ 17', url: 'https://example.org/cp13.pdf' },
            note: 'Reduce floor area by 800 m², then recheck.',
          },
          { id: 'height', label: 'Height', status: 'warn' },
        ]}
      />,
    )
    const [far, height] = screen.getAllByRole('listitem')
    if (!far || !height) throw new Error('Missing rows')
    const table = within(far).getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Actual', 'Required', 'Margin'])
    expect(
      within(table)
        .getAllByRole('cell')
        .map((td) => td.textContent),
    ).toEqual(['8.4', '8:1', '800 m² over'])
    const link = within(far).getByRole('link', { name: 'CP13 ข้อ 17' })
    expect(link.getAttribute('href')).toBe('https://example.org/cp13.pdf')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(within(far).getByText('Reduce floor area by 800 m², then recheck.')).toBeTruthy()
    expect(within(far).queryByRole('button', { name: /apply/i })).toBeNull()
    expect(within(height).queryByRole('link')).toBeNull()
    expect(within(height).queryByRole('table')).toBeNull()
    expect(within(height).getByText('Review')).toBeTruthy()
  })

  it('keeps a passing check to one row and opens its detail on click', () => {
    render(
      <Checklist
        items={[
          {
            id: 'far',
            label: 'Floor area ratio',
            status: 'pass',
            summary: ['4.55 / ≤ 8.00', '3.45 spare'],
            facts: [{ label: 'Actual', value: '4.55' }],
            note: 'Room for more floor area.',
          },
        ]}
      />,
    )
    const row = screen.getByRole('listitem')
    expect(within(row).getByText('4.55 / ≤ 8.00')).toBeTruthy()
    expect(within(row).getByText('3.45 spare')).toBeTruthy()
    expect(within(row).getByText('|').getAttribute('data-separator')).not.toBeNull()
    expect(row.textContent).not.toContain('·')
    expect(within(row).queryByRole('table')).toBeNull()
    const toggle = within(row).getByRole('button', { name: /Floor area ratio/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(within(row).getByRole('table')).toBeTruthy()
    expect(within(row).getByText('Room for more floor area.')).toBeTruthy()
  })

  it('opens a failing check by default', () => {
    render(
      <Checklist
        items={[
          {
            id: 'height',
            label: 'Height',
            status: 'fail',
            summary: ['33.20 / ≤ 30.00 m'],
            facts: [{ label: 'Actual', value: '33.20 m' }],
          },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: /Height/ }).getAttribute('aria-expanded')).toBe(
      'true',
    )
    expect(screen.getByRole('table')).toBeTruthy()
  })
})

it('reveals a requested check after the user closes it and focuses its toggle', () => {
  const item = {
    id: 'height',
    label: 'Height',
    status: 'fail' as const,
    facts: [{ label: 'Actual', value: '33.20 m' }],
  }
  const { rerender } = render(<Checklist items={[item]} />)
  const toggle = screen.getByRole('button', { name: /Height/ })
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  rerender(<Checklist items={[item]} reveal={{ checkId: 'height', request: 1 }} />)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(toggle)
})

it('shows a supplied numeric gap beside status only when expanded', () => {
  render(
    <Checklist
      items={[
        {
          id: 'far',
          label: 'FAR',
          status: 'pass',
          actual: '4.55',
          requirement: '≤ 8.00',
          gap: '3.45 spare',
          facts: [{ label: 'Actual', value: '4.55' }],
        },
      ]}
    />,
  )
  expect(screen.queryByText('3.45 spare')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /FAR/ }))
  expect(screen.getByText('3.45 spare')).toBeTruthy()
})
