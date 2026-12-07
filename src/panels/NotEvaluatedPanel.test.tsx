// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { NotEvaluatedPanel } from './NotEvaluatedPanel'
import { fixtureResult } from './fixtureResult'
import { fixtureStore } from './fixtureStore'

afterEach(cleanup)

describe('NotEvaluatedPanel', () => {
  it('lists each item with reason, source and a Not evaluated mark, closed at first', () => {
    render(<NotEvaluatedPanel store={fixtureStore()} />)
    const button = screen.getByRole('button', { name: /Not evaluated/ })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    for (const item of fixtureResult.notEvaluated) {
      const row = screen.getByText(item.label).closest('li')
      if (!row) throw new Error('Missing row')
      expect(within(row).getByText(item.reason)).toBeTruthy()
      fireEvent.click(within(row).getByRole('button', { name: new RegExp(item.label) }))
      expect(within(row).getByText('Not evaluated')).toBeTruthy()
      const link = within(row).getByRole('link')
      expect(link.getAttribute('href')).toBe(item.source.url)
      expect(link.textContent).toContain(item.source.clause)
    }
  })

  it('is hidden when nothing is unevaluated or there is no ok result', () => {
    const store = fixtureStore()
    store.setState({ result: { ...fixtureResult, notEvaluated: [] } })
    const { container, unmount } = render(<NotEvaluatedPanel store={store} />)
    expect(container.textContent).toBe('')
    unmount()
    store.setState({ result: null })
    expect(render(<NotEvaluatedPanel store={store} />).container.textContent).toBe('')
  })
})
