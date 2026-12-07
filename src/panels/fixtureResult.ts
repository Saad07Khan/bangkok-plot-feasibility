import type { EngineOk } from '../types/engine'
import type { Check, Design, Floor, MeshBuffers } from '../types/results'
import type { RuleSource } from '../types/rules'

const cp13: RuleSource = {
  doc: 'CP13',
  clause: 'ข้อ 17 last para (1), p.37',
  url: 'https://web.archive.org/web/20211229144443/http://www.ratchakitcha.soc.go.th/DATA/PDF/2556/A/041/1.PDF',
  status: 'VERIFIED',
}
const mr33: RuleSource = {
  doc: 'MR33/MR50',
  clause: 'ข้อ 4 (MR50 ข้อ 7)',
  url: 'https://web.archive.org/web/20210730163254/https://www.opsmoac.go.th/nongkhai-dwl-files-411391791882',
  status: 'VERIFIED',
}
const bma44: RuleSource = {
  doc: 'BMA44',
  clause: 'ข้อ 52(1)',
  url: 'https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf',
  status: 'CROSS-CHECKED',
}
const osrSource = { ...cp13, clause: 'ข้อ 17 last para (2), p.37' }
const roadSource = { ...mr33, clause: 'ข้อ 2 (MR50 ข้อ 5)' }
const zoneSource = { ...cp13, clause: 'ข้อ 7(3)(ค) p.5, ข้อ 17 pp.35-37' }
const highRiseSource = { ...mr33, doc: 'MR33', clause: 'ข้อ 1' }
const fireSource = { ...mr33, clause: 'ข้อ 3 (MR50 ข้อ 6)' }
const permeableSource = { ...cp13, clause: 'ข้อ 17 last para (2), p.37' }
const mr55: RuleSource = {
  doc: 'MR55',
  clause: 'ข้อ 44',
  url: 'https://infocenter.oic.go.th/upload/cms/1792382006_7336.pdf',
  status: 'VERIFIED',
}

// Eight 3.0 m floors inside plot A's 6 m inset, a hand-made panel fixture rather than engine output.
const floors: readonly Floor[] = Array.from({ length: 8 }, (_, index) => ({
  index,
  baseM: index * 3,
  heightM: 3,
  areaM2: 1064,
  area: [
    {
      outer: [
        { x: 6, y: 6 },
        { x: 34, y: 6 },
        { x: 34, y: 44 },
        { x: 6, y: 44 },
      ],
      holes: [],
    },
  ],
}))

const emptyMesh = (): MeshBuffers => ({
  positions: new Float32Array(),
  indices: new Uint32Array(),
  edges: new Float32Array(),
})

const towerChecks: readonly Check[] = [
  {
    id: 'far',
    category: 'far-open-space',
    label: 'Floor area ratio',
    status: 'pass',
    actual: '4.26',
    limit: '8:1',
    margin: '7,488 m² below the limit',
    source: cp13,
  },
  {
    id: 'open-space',
    category: 'far-open-space',
    label: 'Open space',
    status: 'pass',
    actual: '936 m²',
    limit: '600 m², land area governs',
    margin: '336 m² above the minimum',
    source: bma44,
  },
  {
    id: 'road-continuity',
    category: 'roads',
    label: 'Road connection',
    status: 'warn',
    actual: 'Not confirmed',
    limit: 'Continues to a public road at least 10 m wide',
    margin: 'Confirm the road connection',
    source: roadSource,
  },
  {
    id: 'zone',
    category: 'zoning',
    label: 'Zone',
    status: 'warn',
    actual: 'ย.10, assumed',
    limit: 'Plot inside ย.10',
    margin: 'Confirm the zone',
    source: zoneSource,
  },
  {
    id: 'high-rise',
    category: 'classification',
    label: 'High-rise building',
    status: 'info',
    actual: '24 m',
    limit: '23 m or taller',
    margin: 'Yes',
    source: highRiseSource,
  },
  {
    id: 'setback',
    category: 'setbacks',
    label: 'High-rise setback',
    status: 'pass',
    actual: '6 m',
    limit: '6 m',
    margin: '0 m spare',
    source: mr33,
  },
  {
    id: 'height-road',
    category: 'height',
    label: 'Height from road',
    status: 'pass',
    actual: '24 m',
    limit: '36 m',
    margin: '12 m below the limit',
    source: mr55,
  },
  {
    id: 'fire-road',
    category: 'fire-access',
    label: 'Fire road',
    status: 'warn',
    actual: '6 m around the building',
    limit: 'Uncovered road at least 6 m wide',
    margin: 'Confirm the fire road surface',
    source: fireSource,
  },
]

const tower: Design = {
  id: 'plot-a-condo',
  name: 'Plot A condo',
  concept: 'tower',
  fits: true,
  note: null,
  floors,
  violations: [],
  metrics: {
    plotAreaM2: 2000,
    footprintM2: 1064,
    gfaM2: 8512,
    far: 8512 / 2000,
    openSpaceM2: 936,
    osr: 936 / 8512,
    coverage: 1064 / 2000,
    heightM: 24,
    floorCount: 8,
  },
  buildingClass: { highRise: true, large: true, extraLarge: false },
  checks: towerChecks,
}

// Seven floors stay under the 23 m high-rise line.
const lowRise: Design = {
  ...tower,
  id: 'plot-a-low-rise',
  name: 'Plot A low-rise',
  concept: 'low-rise',
  floors: floors.slice(0, 7),
  metrics: {
    ...tower.metrics,
    gfaM2: 7448,
    far: 7448 / 2000,
    osr: 936 / 7448,
    heightM: 21,
    floorCount: 7,
  },
  buildingClass: { highRise: false, large: true, extraLarge: false },
  checks: towerChecks
    .filter((check) => check.id !== 'setback')
    .map((check) =>
      check.id === 'high-rise' ? { ...check, status: 'info', actual: '21 m', margin: 'No' } : check,
    ),
}

export const fixtureResult: EngineOk = {
  id: 1,
  kind: 'ok',
  setbacks: { band: [], labels: [] },
  roads: [],
  notEvaluated: [
    {
      id: 'permeable',
      label: 'Permeable area',
      reason: 'Surface types are not drawn, so permeable area is not measured.',
      source: permeableSource,
    },
  ],
  origin: [100.56, 13.73],
  plotAreaM2: 2000,
  envelope: floors,
  rules: [
    { id: 'far', label: 'Maximum FAR', value: '8:1', source: cp13 },
    { id: 'osr', label: 'Minimum OSR', value: '4%', source: osrSource },
    { id: 'setback', label: 'High-rise setback', value: '6 m', source: mr33 },
    { id: 'open-space', label: 'Open space', value: '30% of land', source: bma44 },
  ],
  designs: [tower, lowRise],
  meshes: {
    envelope: emptyMesh(),
    designs: [emptyMesh(), emptyMesh()],
    outside: [emptyMesh(), emptyMesh()],
    heightPlane: emptyMesh(),
  },
}
