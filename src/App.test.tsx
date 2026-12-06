// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { App } from './App'

describe('App', () => {
  it('renders the app shell with its title', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Bangkok Plot Feasibility' })).toBeTruthy()
  })
})
