// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { Checklist } from './Checklist'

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
})
