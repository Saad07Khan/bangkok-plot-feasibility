// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { createAppStore } from '../state/store'
import { useWorkspaceLayout } from './useWorkspaceLayout'

describe('useWorkspaceLayout', () => {
  it('starts with the dock and panel open on the how to use tab', () => {
    const { result } = renderHook(() => useWorkspaceLayout())
    expect(result.current.dockOpen).toBe(true)
    expect(result.current.panelOpen).toBe(true)
    expect(result.current.tab).toBe('help')
    expect(result.current.reveal).toBeUndefined()
  })

  it('opens the checks tab when a plot appears', () => {
    const store = createAppStore()
    const { result } = renderHook(() => useWorkspaceLayout(store))
    act(() => store.setState({ plot: { ring: [[100.5, 13.7]], roads: [] } }))
    expect(result.current.tab).toBe('checks')
  })

  it('opens how to use again when the plot is cleared', () => {
    const store = createAppStore()
    store.setState({ plot: { ring: [[100.5, 13.7]], roads: [] } })
    const { result } = renderHook(() => useWorkspaceLayout(store))
    act(() => result.current.setTab('checks'))
    act(() => store.setState({ plot: null }))
    expect(result.current.tab).toBe('help')
  })

  it('toggles the dock and the panel on their own', () => {
    const { result } = renderHook(() => useWorkspaceLayout())
    act(() => result.current.toggleDock())
    expect(result.current.dockOpen).toBe(false)
    expect(result.current.panelOpen).toBe(true)
    act(() => result.current.togglePanel())
    expect(result.current.panelOpen).toBe(false)
  })

  it('opens a collapsed panel on the help tab', () => {
    const { result } = renderHook(() => useWorkspaceLayout())
    act(() => result.current.togglePanel())
    act(() => result.current.showHelp())
    expect(result.current.panelOpen).toBe(true)
    expect(result.current.tab).toBe('help')
  })

  it('reveals a check on the checks tab with a new request each time', () => {
    const { result } = renderHook(() => useWorkspaceLayout())
    act(() => result.current.setTab('rules'))
    act(() => result.current.revealCheck('design-a', 'far'))
    expect(result.current.tab).toBe('checks')
    expect(result.current.reveal).toEqual({ designId: 'design-a', checkId: 'far', request: 1 })
    act(() => result.current.revealCheck('design-a', 'far'))
    expect(result.current.reveal?.request).toBe(2)
  })
})
