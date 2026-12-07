import { transfer } from 'comlink'
import type { EngineRequest, EngineResult } from '../types/engine'
import { run } from './engine'

export function runTransferred(request: EngineRequest): EngineResult {
  const result = run(request)
  if (result.kind === 'invalid') return result
  const meshes = [
    result.meshes.envelope,
    ...result.meshes.designs,
    ...result.meshes.outside,
    result.meshes.heightPlane,
    ...(result.meshes.unmarked ?? []),
    ...(result.meshes.checkHighlights ?? []).flatMap((highlights) =>
      Object.values(highlights).flatMap((pair) => [pair.design, pair.outside]),
    ),
  ]
  return transfer(result, [
    ...new Set(
      meshes.flatMap((mesh) => [mesh.positions.buffer, mesh.indices.buffer, mesh.edges.buffer]),
    ),
  ])
}
