import type { LocalEdge } from './plot'

const edgeLengthM = (edge: LocalEdge) => Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)

// Longest run of consecutive ring edges that front a road at least minWidthM wide (MR33 ข้อ 2).
export function frontageChainM(edges: readonly LocalEdge[], minWidthM: number): number {
  const qualifies = edges.map((edge) => edge.widthM !== null && edge.widthM >= minWidthM)
  if (qualifies.every(Boolean)) return edges.reduce((sum, edge) => sum + edgeLengthM(edge), 0)
  const start = qualifies.indexOf(false)
  let best = 0,
    run = 0
  for (let step = 1; step <= edges.length; step++) {
    const i = (start + step) % edges.length
    const edge = edges[i]
    if (edge && qualifies[i]) run += edgeLengthM(edge)
    else run = 0
    best = Math.max(best, run)
  }
  return best
}
