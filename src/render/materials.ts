import { DoubleSide, LineBasicMaterial, MeshBasicMaterial } from 'three'

export const MATERIAL_ROLES = [
  'designEdges',
  'designFill',
  'outsideFill',
  'heightPlaneFill',
  'outsideEdges',
  'envelopeFill',
  'envelopeEdges',
] as const

export type MaterialRole = (typeof MATERIAL_ROLES)[number]

// Opaque edges first, then translucent fills, and the envelope ghost last so it never hides a design.
export const RENDER_ORDER: Readonly<Record<MaterialRole, number>> = {
  designEdges: 1,
  designFill: 2,
  outsideFill: 3,
  outsideEdges: 1,
  heightPlaneFill: 4,
  envelopeFill: 4,
  envelopeEdges: 5,
}

export type RenderMaterials = {
  readonly designEdges: LineBasicMaterial
  readonly designFill: MeshBasicMaterial
  readonly outsideFill: MeshBasicMaterial
  readonly heightPlaneFill: MeshBasicMaterial
  readonly outsideEdges: LineBasicMaterial
  readonly envelopeFill: MeshBasicMaterial
  readonly envelopeEdges: LineBasicMaterial
}

const DESIGN_COLOR = 0x2563eb
const DESIGN_EDGE_COLOR = 0x1e3a8a
const OUTSIDE_COLOR = 0xd92d20
const ENVELOPE_COLOR = 0x334155

const DESIGN_FILL_OPACITY = 0.3
const OUTSIDE_FILL_OPACITY = 0.45
const ENVELOPE_FILL_OPACITY = 0.04
const ENVELOPE_EDGE_OPACITY = 0.4

// MapLibre blends custom layers with ONE, ONE_MINUS_SRC_ALPHA, so translucent output must be premultiplied.
function translucentFill(color: number, opacity: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: DoubleSide,
  })
}

export function createMaterials(): RenderMaterials {
  return {
    designEdges: new LineBasicMaterial({ color: DESIGN_EDGE_COLOR }),
    designFill: translucentFill(DESIGN_COLOR, DESIGN_FILL_OPACITY),
    outsideFill: translucentFill(OUTSIDE_COLOR, OUTSIDE_FILL_OPACITY),
    outsideEdges: new LineBasicMaterial({ color: OUTSIDE_COLOR }),
    heightPlaneFill: translucentFill(ENVELOPE_COLOR, 0.08),
    envelopeFill: translucentFill(ENVELOPE_COLOR, ENVELOPE_FILL_OPACITY),
    envelopeEdges: new LineBasicMaterial({
      color: ENVELOPE_COLOR,
      opacity: ENVELOPE_EDGE_OPACITY,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    }),
  }
}

export function disposeMaterials(materials: RenderMaterials): void {
  for (const role of MATERIAL_ROLES) materials[role].dispose()
}
