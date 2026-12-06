import { transfer } from 'comlink'
import type { EngineRequest, EngineResult } from '../types/engine'
import { run } from './engine'

export function runTransferred(request: EngineRequest): EngineResult {
  const result = run(request)
  if (result.kind === 'invalid') return result
  const meshes = [result.meshes.envelope, ...result.meshes.designs]
  return transfer(
    result,
    meshes.flatMap((mesh) => [mesh.positions.buffer, mesh.indices.buffer, mesh.edges.buffer]),
  )
}
