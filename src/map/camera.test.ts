import { flatOrTilted, focusPlot, START_PITCH } from './camera'

const camera = (pitch: number) => ({
  getPitch: () => pitch,
  getBearing: () => 30,
  easeTo: vi.fn(),
  fitBounds: vi.fn(),
})

describe('camera', () => {
  it('flattens a tilted view to 2D and tilts a flat one back to the start pitch, keeping the bearing', () => {
    const tilted = camera(50)
    flatOrTilted(tilted)
    expect(tilted.easeTo).toHaveBeenCalledWith({ pitch: 0 })
    const flat = camera(0)
    flatOrTilted(flat)
    expect(flat.easeTo).toHaveBeenCalledWith({ pitch: START_PITCH })
  })

  it('fits the plot with padding, keeping pitch and bearing', () => {
    const map = camera(40)
    focusPlot(map, [
      [100.5, 13.7],
      [100.52, 13.71],
      [100.51, 13.72],
    ])
    expect(map.fitBounds).toHaveBeenCalledWith(
      [
        [100.5, 13.7],
        [100.52, 13.72],
      ],
      expect.objectContaining({ pitch: 40, bearing: 30, padding: expect.any(Number) }),
    )
  })

  it('turns to a given bearing when one is passed', () => {
    const map = camera(40)
    focusPlot(map, [[100.5, 13.7]], -84)
    expect(map.fitBounds).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ pitch: 40, bearing: -84 }),
    )
  })

  it('does nothing without a plot', () => {
    const map = camera(40)
    focusPlot(map, [])
    expect(map.fitBounds).not.toHaveBeenCalled()
  })
})
