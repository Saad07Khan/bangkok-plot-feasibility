import { Color, DoubleSide, type Material } from 'three'
import { createMaterials, disposeMaterials, MATERIAL_ROLES, RENDER_ORDER } from './materials'

const translucentRoles = [
  'designFill',
  'outsideFill',
  'heightPlaneFill',
  'envelopeFill',
  'envelopeEdges',
] as const
const opaqueRoles = ['designEdges'] as const

describe('createMaterials', () => {
  const materials = createMaterials()

  it.each(translucentRoles)('%s blends premultiplied and writes no depth', (role) => {
    const m = materials[role]
    expect(m.transparent).toBe(true)
    expect(m.premultipliedAlpha).toBe(true)
    expect(m.depthWrite).toBe(false)
    expect(m.depthTest).toBe(true)
  })

  it.each(opaqueRoles)('%s is opaque and writes depth', (role) => {
    const m = materials[role]
    expect(m.transparent).toBe(false)
    expect(m.opacity).toBe(1)
    expect(m.depthWrite).toBe(true)
  })

  it('fills designs at about 0.3 opacity, both sides', () => {
    expect(materials.designFill.opacity).toBeCloseTo(0.3, 1)
    expect(materials.designFill.side).toBe(DoubleSide)
  })

  it('keeps the envelope a faint ghost, fainter than its lines and the design', () => {
    expect(materials.envelopeFill.opacity).toBeLessThan(materials.envelopeEdges.opacity)
    expect(materials.envelopeFill.opacity).toBeLessThan(materials.designFill.opacity)
  })

  it('keeps the envelope fill very light so it never darkens the design', () => {
    expect(materials.envelopeFill.opacity).toBeLessThanOrEqual(0.04)
    expect(materials.envelopeEdges.opacity).toBeLessThanOrEqual(0.4)
  })

  it('has its own red material for volume outside the envelope', () => {
    expect(materials.outsideFill).not.toBe(materials.designFill)
    const { r, g, b } = materials.outsideFill.color
    expect(r).toBeGreaterThan(g * 2)
    expect(r).toBeGreaterThan(b * 2)
    expect(materials.outsideFill.color.equals(new Color(materials.designFill.color))).toBe(false)
  })

  it('draws opaque edges first, then design fills, then the envelope last', () => {
    expect(RENDER_ORDER.designEdges).toBeLessThan(RENDER_ORDER.designFill)
    expect(RENDER_ORDER.designFill).toBeLessThan(RENDER_ORDER.outsideFill)
    expect(RENDER_ORDER.outsideFill).toBeLessThan(RENDER_ORDER.envelopeFill)
    expect(RENDER_ORDER.envelopeFill).toBeLessThan(RENDER_ORDER.envelopeEdges)
  })
})

describe('disposeMaterials', () => {
  it('disposes every material once', () => {
    const materials = createMaterials()
    const disposed: Material[] = []
    for (const role of MATERIAL_ROLES) {
      materials[role].addEventListener('dispose', (e) => disposed.push(e.target))
    }
    disposeMaterials(materials)
    expect(disposed).toHaveLength(MATERIAL_ROLES.length)
    expect(new Set(disposed).size).toBe(MATERIAL_ROLES.length)
  })
})
