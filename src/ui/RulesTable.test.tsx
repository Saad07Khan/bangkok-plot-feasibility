// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { RulesTable } from './RulesTable'

describe('RulesTable', () => {
  it('lists each rule with its value and a source link', () => {
    render(
      <RulesTable
        caption="Rules for this plot"
        rows={[
          {
            id: 'far',
            rule: 'FAR',
            value: '5 : 1',
            source: { label: 'Clause 1', url: 'https://example.org/a' },
          },
          {
            id: 'osr',
            rule: 'Open space',
            value: '6%',
            source: { label: 'Clause 2', url: 'https://example.org/b' },
          },
        ]}
      />,
    )
    const table = screen.getByRole('table', { name: 'Rules for this plot' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(3)
    const link = within(rows[1]!).getByRole('link', { name: 'Clause 1' })
    expect(link.getAttribute('href')).toBe('https://example.org/a')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })
})
