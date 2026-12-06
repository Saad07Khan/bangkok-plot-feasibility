// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { Card } from './Card'

describe('Card', () => {
  it('renders its title as a heading and its content', () => {
    render(
      <Card title="Envelope">
        <p>Fits the plot.</p>
      </Card>,
    )
    expect(screen.getByRole('heading', { name: 'Envelope' })).toBeTruthy()
    expect(screen.getByText('Fits the plot.')).toBeTruthy()
  })

  it('renders without a title', () => {
    render(<Card>Plain</Card>)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.getByText('Plain')).toBeTruthy()
  })
})
