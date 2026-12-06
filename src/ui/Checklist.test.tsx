// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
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
})
