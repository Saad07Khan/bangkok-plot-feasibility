// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { StatusChip } from './StatusChip'

describe('StatusChip', () => {
  it.each([
    ['pass', 'Pass'],
    ['fail', 'Fail'],
    ['warn', 'Review'],
    ['not-evaluated', 'Not evaluated'],
  ] as const)('shows %s as text, not colour alone', (status, text) => {
    render(<StatusChip status={status} />)
    expect(screen.getByText(text).closest('[data-status]')?.getAttribute('data-status')).toBe(
      status,
    )
  })

  it('accepts a custom label', () => {
    render(<StatusChip status="pass" label="Within limit" />)
    expect(screen.getByText('Within limit')).toBeTruthy()
  })
})
