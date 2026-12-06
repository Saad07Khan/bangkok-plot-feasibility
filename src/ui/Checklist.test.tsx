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
})
