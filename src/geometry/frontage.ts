import type { LocalEdge } from './plot'

const edgeLengthM = (edge: LocalEdge) => Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)

// Longest run of consecutive ring edges that front a road at least minWidthM wide (MR33 ข้อ 2).
export function frontageChainM(edges: readonly LocalEdge[], minWidthM: number): number {
  return frontageChain(edges, minWidthM).lengthM
}

export function frontageChain(edges: readonly LocalEdge[], minWidthM: number) {
  const qualifies = edges.map((edge) => edge.widthM !== null && edge.widthM >= minWidthM)
  if (qualifies.every(Boolean))
    return {
      lengthM: edges.reduce((sum, edge) => sum + edgeLengthM(edge), 0),
      keys: edges.map((edge) => edge.key),
    }
  const start = qualifies.indexOf(false)
  let best = 0,
    run = 0
  let keys: string[] = [],
    bestKeys: string[] = []
  for (let step = 1; step <= edges.length; step++) {
    const i = (start + step) % edges.length
    const edge = edges[i]
    if (edge && qualifies[i]) {
      run += edgeLengthM(edge)
      keys.push(edge.key)
    } else {
      run = 0
      keys = []
    }
    if (run > best) {
      best = run
      bestKeys = [...keys]
    }
  }
  return { lengthM: best, keys: bestKeys }
}
