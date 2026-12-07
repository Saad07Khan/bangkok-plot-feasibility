// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { inputFor } from '../geometry/test-plots'
import { edgeKey } from '../geometry/plot'
import { createAppStore } from '../state/store'
import { attachEdgePicking } from '../map/edgePicking'
import { edgeFeatures } from '../map/plotEdges'
import { fakeMap } from '../map/testing/fakeMap'
import { InputsPanel } from './InputsPanel'

afterEach(cleanup)

it('keeps the map pick, road select, slider target and highlight on the same road', () => {
  const store = createAppStore()
  const plot = inputFor()
  const a = plot.ring[1],
    b = plot.ring[2]
  if (!a || !b) throw new Error('Missing edge')
  const second = { key: edgeKey(a, b), widthM: 20 }
  store.getState().commitPlot({ ...plot, roads: [...plot.roads, second] })
  const fake = fakeMap()
  const picking = attachEdgePicking(fake.map, store, {
    canPick: () => true,
    onHover() {},
    onPick() {},
  })
  render(<InputsPanel store={store} />)
  const pa = fake.map.project(a),
    pb = fake.map.project(b)
  const event = { point: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } }
  act(() => {
    fake.fire('mousedown', event)
    fake.fire('click', event)
  })
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Road edge' }).value).toBe(
    second.key,
  )
  expect(screen.getByRole<HTMLInputElement>('slider').value).toBe('20')
  expect(
    edgeFeatures(store.getState().plot, store.getState().selectedRoadKey)
      .features.filter((feature) => feature.properties.selected)
      .map((feature) => feature.properties.key),
  ).toEqual([second.key])
  fireEvent.change(screen.getByRole('slider'), { target: { value: '22' } })
  expect(store.getState().plot?.roads).toEqual([plot.roads[0], { ...second, widthM: 22 }])
  act(() => store.getState().removeRoad(second.key))
  expect(store.getState().selectedRoadKey).toBe(plot.roads[0]?.key)
  expect(screen.getByRole<HTMLInputElement>('slider').value).toBe('12')
  picking.detach()
})
