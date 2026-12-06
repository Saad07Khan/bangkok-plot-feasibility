// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { Collapsible } from './Collapsible'

afterEach(cleanup)

function Harness({ initial }: { initial: boolean }) {
  const [open, setOpen] = useState(initial)
  return (
    <Collapsible title="Roads" summary="1 pass · 1 fail" open={open} onOpenChange={setOpen}>
      <p>Road rows</p>
    </Collapsible>
  )
}

describe('Collapsible', () => {
  it('is a heading button that controls its region', () => {
    render(<Harness initial={false} />)
    const button = screen.getByRole('button', { name: /Roads/ })
    expect(button.textContent).toContain('1 pass · 1 fail')
    expect(button.closest('h4')).toBeTruthy()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    const region = document.getElementById(button.getAttribute('aria-controls') ?? '')
    expect(region?.hidden).toBe(true)
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(region?.hidden).toBe(false)
    expect(screen.getByText('Road rows')).toBeTruthy()
  })

  it('starts open when asked and closes again', () => {
    render(<Harness initial />)
    const button = screen.getByRole('button', { name: /Roads/ })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('uses a native button so Enter and Space work from the keyboard', () => {
    render(<Harness initial={false} />)
    const button = screen.getByRole('button', { name: /Roads/ })
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
  })
})
