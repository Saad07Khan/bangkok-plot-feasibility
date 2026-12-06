import type { LngLat, Ring, Vec2 } from '../types/geometry'
import type { BuildingType } from '../types/plot'

export type ExpectedId =
  | 'road-setback'
  | 'ground-envelope-area'
  | 'envelope-pieces'
  | 'far-cap-gfa'
  | 'max-height-at'
  | 'min-open-space-land'
  | 'max-footprint-for-open-space'

export type Expected = {
  readonly id: ExpectedId
  readonly value: number
  readonly unit: 'm' | 'm2' | 'count'
  readonly tolerance: number
  readonly at?: Vec2
  readonly how: string
  readonly clauses: readonly string[]
}

export type PlotFixture = {
  readonly id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  readonly name: string
  readonly origin: LngLat
  readonly ring: Ring
  // Edge i runs from ring[i] to ring[i + 1].
  readonly roads: readonly { readonly edge: number; readonly widthM: number }[]
  readonly buildingType: BuildingType
  readonly designClass: 'high-rise' | 'low-rise house'
  readonly areaM2: number
  readonly expected: readonly Expected[]
}

const bangkok: LngLat = [100.56, 13.73]

const MR33_SETBACK = 'MR33 ข้อ 4 (MR50 ข้อ 7)'
const MR55_HEIGHT = 'MR55 ข้อ 44'
const BMA44_HEIGHT = 'BMA44 ข้อ 49'

const rect = (w: number, h: number): Ring => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]

// Width of the bulge an inset of 6 m makes past a reflex corner of an 8 m neck, from 2 * integral 0..4 of (6 - sqrt(36 - t^2)).
const neckBulgeM2 = 2 * (24 - (2 * Math.sqrt(20) + 18 * Math.asin(2 / 3)))

export const plotFixtures: readonly PlotFixture[] = [
  {
    id: 'A',
    name: 'Rectangle, 40 m frontage, 12 m road, condo',
    origin: bangkok,
    ring: rect(40, 50),
    roads: [{ edge: 0, widthM: 12 }],
    buildingType: 'condo',
    designClass: 'high-rise',
    areaM2: 2000,
    expected: [
      {
        id: 'road-setback',
        value: 1.2,
        unit: 'm',
        tolerance: 0.001,
        how: '1/10 of a 12 m road, for a building over 2 storeys or 8 m',
        clauses: ['MR55 ข้อ 41 para 2 (2)', 'BMA44 ข้อ 50'],
      },
      {
        id: 'ground-envelope-area',
        value: 1064,
        unit: 'm2',
        tolerance: 0.01,
        how: 'High-rise 6 m from every edge governs the 1.2 m road setback: 28 x 38',
        clauses: [MR33_SETBACK],
      },
      {
        id: 'far-cap-gfa',
        value: 16000,
        unit: 'm2',
        tolerance: 0.01,
        how: '8:1 on 2,000 m²; the zone cap is below the national 10:1',
        clauses: ['CP13 ข้อ 17 last para (1)', 'MR33 ข้อ 5 (MR50 ข้อ 7)'],
      },
      {
        id: 'max-height-at',
        value: 36,
        unit: 'm',
        tolerance: 0.001,
        at: { x: 20, y: 6 },
        how: '2 x (6 m to the plot edge + 12 m road)',
        clauses: [MR55_HEIGHT, BMA44_HEIGHT],
      },
      {
        id: 'min-open-space-land',
        value: 600,
        unit: 'm2',
        tolerance: 0.01,
        how: '30% of 2,000 m² of land; the design also checks 4% of GFA and 30% of the largest floor',
        clauses: ['MR33 ข้อ 6 (MR50 ข้อ 7)', 'BMA44 ข้อ 52(1)'],
      },
    ],
  },
  {
    id: 'B',
    name: 'Concave L, 12 m road, condo',
    origin: bangkok,
    ring: [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 20, y: 20 },
      { x: 20, y: 40 },
      { x: 0, y: 40 },
    ],
    roads: [{ edge: 0, widthM: 12 }],
    buildingType: 'condo',
    designClass: 'high-rise',
    areaM2: 1200,
    expected: [
      {
        id: 'ground-envelope-area',
        value: 420 - 9 * Math.PI,
        unit: 'm2',
        tolerance: 0.05,
        how: 'Two 28 x 8 arms (384 m² with overlap removed) plus the 6 x 6 square at the inner corner less a quarter circle of radius 6',
        clauses: [MR33_SETBACK],
      },
    ],
  },
  {
    id: 'C',
    name: 'Corner plot, 12 m road south, 20 m road west, condo',
    origin: bangkok,
    ring: rect(30, 30),
    roads: [
      { edge: 0, widthM: 12 },
      { edge: 3, widthM: 20 },
    ],
    buildingType: 'condo',
    designClass: 'high-rise',
    areaM2: 900,
    expected: [
      {
        id: 'max-height-at',
        value: 36,
        unit: 'm',
        tolerance: 0.001,
        at: { x: 20, y: 6 },
        how: 'Nearest road is the south one: 2 x (6 + 12)',
        clauses: [MR55_HEIGHT, BMA44_HEIGHT],
      },
      {
        id: 'max-height-at',
        value: 52,
        unit: 'm',
        tolerance: 0.001,
        at: { x: 6, y: 20 },
        how: 'Nearest road is the west one: 2 x (6 + 20)',
        clauses: [MR55_HEIGHT, BMA44_HEIGHT],
      },
      {
        id: 'max-height-at',
        value: 44,
        unit: 'm',
        tolerance: 0.001,
        at: { x: 15, y: 10 },
        how: 'Nearest road is the south one: 2 x (10 + 12)',
        clauses: [MR55_HEIGHT, BMA44_HEIGHT],
      },
    ],
  },
  {
    id: 'D',
    name: 'Waisted plot, two 30 m squares joined by an 8 m neck, condo',
    origin: bangkok,
    ring: [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 11 },
      { x: 40, y: 11 },
      { x: 40, y: 0 },
      { x: 70, y: 0 },
      { x: 70, y: 30 },
      { x: 40, y: 30 },
      { x: 40, y: 19 },
      { x: 30, y: 19 },
      { x: 30, y: 30 },
      { x: 0, y: 30 },
    ],
    roads: [{ edge: 0, widthM: 12 }],
    buildingType: 'condo',
    designClass: 'high-rise',
    areaM2: 1880,
    expected: [
      {
        id: 'envelope-pieces',
        value: 2,
        unit: 'count',
        tolerance: 0,
        how: 'The 8 m neck is narrower than 2 x 6 m, so the setback cuts it',
        clauses: [MR33_SETBACK],
      },
      {
        id: 'ground-envelope-area',
        value: 2 * (324 + neckBulgeM2),
        unit: 'm2',
        tolerance: 0.05,
        how: 'Two 18 x 18 squares, each with a small bulge toward the neck where the nearest boundary is the neck corner',
        clauses: [MR33_SETBACK],
      },
    ],
  },
  {
    id: 'E',
    name: 'Small plot, 10 x 10 m, condo',
    origin: bangkok,
    ring: rect(10, 10),
    roads: [{ edge: 0, widthM: 12 }],
    buildingType: 'condo',
    designClass: 'high-rise',
    areaM2: 100,
    expected: [
      {
        id: 'ground-envelope-area',
        value: 0,
        unit: 'm2',
        tolerance: 0.001,
        how: '6 m from every edge leaves nothing on a 10 m plot',
        clauses: [MR33_SETBACK],
      },
      {
        id: 'envelope-pieces',
        value: 0,
        unit: 'count',
        tolerance: 0,
        how: 'Empty envelope',
        clauses: [MR33_SETBACK],
      },
    ],
  },
  {
    id: 'F',
    name: 'Plot A with a 2-storey house under 8 m',
    origin: bangkok,
    ring: rect(40, 50),
    roads: [{ edge: 0, widthM: 12 }],
    buildingType: 'house',
    designClass: 'low-rise house',
    areaM2: 2000,
    expected: [
      {
        id: 'road-setback',
        value: 1,
        unit: 'm',
        tolerance: 0.001,
        how: 'No road tier for up to 2 storeys and 8 m; the 1 m clear space all round still applies',
        clauses: ['MR55 ข้อ 41 para 2', 'BMA44 ข้อ 50', 'BMA44 ข้อ 55'],
      },
      {
        id: 'ground-envelope-area',
        value: 1692,
        unit: 'm2',
        tolerance: 0.01,
        how: '2 m from the three neighbour edges (walls with openings, up to 9 m) and 1 m from the road: 36 x 47',
        clauses: ['MR55 ข้อ 50 (1)-(2)', 'BMA44 ข้อ 54', 'BMA44 ข้อ 55'],
      },
      {
        id: 'max-footprint-for-open-space',
        value: 1400,
        unit: 'm2',
        tolerance: 0.01,
        how: 'Open space at least 30% of land (600 m²) leaves at most 1,400 m² covered; 30% of the largest floor allows 1,538 m², so land governs',
        clauses: ['BMA44 ข้อ 52(1)', 'MR55 ข้อ 33(1)'],
      },
    ],
  },
]
