import { EMPTY_BUFFERS } from '../meshes'
import { plotFixtures, type PlotFixture } from '../../fixtures/plots'
import type { EngineOk } from '../../types/engine'
import type { Design, Floor, MeshBuffers } from '../../types/results'

// Dev-only stand-in for the engine: plot A's envelope and one design, hand-built from the fixture.

function findPlotA(): PlotFixture {
  const plot = plotFixtures.find((p) => p.id === 'A')
  if (!plot) throw new Error('Plot A fixture is missing')
  return plot
}

export const PLOT_A = findPlotA()
const fixture = PLOT_A

const expected = (id: string): number => {
  const value = fixture.expected.find((e) => e.id === id)?.value
  if (value === undefined) throw new Error(`Plot A fixture has no ${id}`)
  return value
}

// Fixture A: 6 m high-rise setback on every edge, height 2 x (distance to road edge + road width), floors of 3.0 m (build plan decision 1).
const SETBACK_M = 6
const FLOOR_HEIGHT_M = 3
const HEIGHT_PER_ROAD_DISTANCE = 2
const ROAD_WIDTH_M = fixture.roads[0]?.widthM ?? 0
const PLOT_WIDTH_M = Math.max(...fixture.ring.map((v) => v.x))
const PLOT_DEPTH_M = Math.max(...fixture.ring.map((v) => v.y))

type Box = { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number }

// The road runs along y = 0, so the height limit pushes each floor's south face north.
function envelopeBoxes(): Box[] {
  const boxes: Box[] = []
  const y1 = PLOT_DEPTH_M - SETBACK_M
  for (let i = 0; ; i++) {
    const z0 = i * FLOOR_HEIGHT_M
    const z1 = z0 + FLOOR_HEIGHT_M
    const y0 = Math.max(SETBACK_M, z1 / HEIGHT_PER_ROAD_DISTANCE - ROAD_WIDTH_M)
    if (y0 >= y1) return boxes
    boxes.push({ x0: SETBACK_M, y0, x1: PLOT_WIDTH_M - SETBACK_M, y1, z0, z1 })
  }
}

const boxArea = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0)

function designBoxes(envelope: readonly Box[], gfaCapM2: number): Box[] {
  const boxes: Box[] = []
  let gfa = 0
  for (const box of envelope) {
    if (gfa + boxArea(box) > gfaCapM2) break
    gfa += boxArea(box)
    boxes.push(box)
  }
  return boxes
}

function floorOf(box: Box, index: number): Floor {
  const outer = [
    { x: box.x0, y: box.y0 },
    { x: box.x1, y: box.y0 },
    { x: box.x1, y: box.y1 },
    { x: box.x0, y: box.y1 },
  ]
  return {
    index,
    baseM: box.z0,
    heightM: box.z1 - box.z0,
    area: [{ outer, holes: [] }],
    areaM2: boxArea(box),
  }
}

const BOX_FACES = [
  [0, 1, 2, 0, 2, 3],
  [4, 6, 5, 4, 7, 6],
  [0, 4, 5, 0, 5, 1],
  [1, 5, 6, 1, 6, 2],
  [2, 6, 7, 2, 7, 3],
  [3, 7, 4, 3, 4, 0],
].flat()

const BOX_EDGES = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]

function boxBuffers(boxes: readonly Box[]): MeshBuffers {
  const positions = new Float32Array(boxes.length * 8 * 3)
  const indices = new Uint32Array(boxes.length * BOX_FACES.length)
  const edges = new Float32Array(boxes.length * BOX_EDGES.length * 3)
  boxes.forEach((b, n) => {
    const corners = [b.z0, b.z1].flatMap((z) => [
      [b.x0, b.y0, z],
      [b.x1, b.y0, z],
      [b.x1, b.y1, z],
      [b.x0, b.y1, z],
    ])
    positions.set(corners.flat(), n * 24)
    indices.set(
      BOX_FACES.map((i) => i + n * 8),
      n * BOX_FACES.length,
    )
    edges.set(
      BOX_EDGES.flatMap((i) => corners[i] ?? []),
      n * BOX_EDGES.length * 3,
    )
  })
  return { positions, indices, edges }
}

function designOf(boxes: readonly Box[]): Design {
  const floors = boxes.map(floorOf)
  const gfaM2 = floors.reduce((sum, f) => sum + f.areaM2, 0)
  const footprintM2 = floors[0]?.areaM2 ?? 0
  const openSpaceM2 = fixture.areaM2 - footprintM2
  const heightM = (boxes.at(-1)?.z1 ?? 0) - (boxes[0]?.z0 ?? 0)
  return {
    id: 'harness-a',
    name: 'Plot A tower',
    concept: 'tower',
    fits: true,
    note: null,
    floors,
    violations: [],
    metrics: {
      plotAreaM2: fixture.areaM2,
      footprintM2,
      gfaM2,
      far: gfaM2 / fixture.areaM2,
      openSpaceM2,
      osr: openSpaceM2 / gfaM2,
      coverage: footprintM2 / fixture.areaM2,
      heightM,
      floorCount: floors.length,
    },
    checks: [],
    buildingClass: { highRise: true, large: false, extraLarge: false },
  }
}

export function plotAResult(): Omit<EngineOk, 'id'> {
  const envelope = envelopeBoxes()
  const design = designBoxes(envelope, expected('far-cap-gfa'))
  return {
    kind: 'ok',
    setbacks: { band: [], labels: [] },
    roads: [],
    notEvaluated: [],
    origin: fixture.origin,
    plotAreaM2: fixture.areaM2,
    envelope: envelope.map(floorOf),
    rules: [],
    designs: [designOf(design)],
    meshes: {
      envelope: boxBuffers(envelope),
      designs: [boxBuffers(design)],
      outside: [EMPTY_BUFFERS],
      heightPlane: EMPTY_BUFFERS,
    },
  }
}
