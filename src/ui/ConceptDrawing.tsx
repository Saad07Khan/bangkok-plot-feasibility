import type { Ring, Vec2 } from '../types/geometry'
import type { Floor } from '../types/results'
import styles from './ConceptDrawing.module.css'

const ISO_COS = Math.sqrt(3) / 2
const ISO_SIN = 0.5
const VIEW_PADDING = 0.08
const iso = (point: Vec2, heightM: number) => ({
  x: (point.x - point.y) * ISO_COS,
  y: (point.x + point.y) * ISO_SIN - heightM,
})
const coordinate = (point: Vec2) => `${point.x},${point.y}`
function outline(ring: Ring, heightM: number): string {
  return ring.length ? `M${ring.map((point) => coordinate(iso(point, heightM))).join(' L')} Z` : ''
}

export function ConceptDrawing({ floors }: { floors: readonly Floor[] }) {
  const drawings = floors.map((floor) => {
    const rings = floor.area.flatMap((polygon) => [polygon.outer, ...polygon.holes])
    const topM = floor.baseM + floor.heightM
    const points = rings.flatMap((ring) =>
      ring.flatMap((point) => [iso(point, floor.baseM), iso(point, topM)]),
    )
    const path = rings
      .map((ring) =>
        [
          outline(ring, floor.baseM),
          outline(ring, topM),
          ...ring.map(
            (point) => `M${coordinate(iso(point, floor.baseM))} L${coordinate(iso(point, topM))}`,
          ),
        ].join(' '),
      )
      .join(' ')
    return { index: floor.index, points, path }
  })
  const points = drawings.flatMap((drawing) => drawing.points)
  if (!points.length) return null
  const minX = Math.min(...points.map((p) => p.x)),
    minY = Math.min(...points.map((p) => p.y))
  const width = Math.max(...points.map((p) => p.x)) - minX,
    height = Math.max(...points.map((p) => p.y)) - minY
  const padding = Math.max(width, height) * VIEW_PADDING
  if (!padding) return null
  return (
    <svg
      data-concept-drawing
      className={styles.drawing}
      viewBox={`${minX - padding} ${minY - padding} ${width + padding * 2} ${height + padding * 2}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {drawings.map((drawing) => (
        <path
          key={drawing.index}
          data-floor={drawing.index}
          d={drawing.path}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}
