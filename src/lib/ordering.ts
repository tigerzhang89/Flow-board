import type { CardData } from '../types'

const GAP = 1000

export interface Placement {
  id: string
  position: number
}

/**
 * Positions to write so that `id` lands before `beforeId` (or at the end) in
 * `column`, which is the target column's cards in order, without the moved card.
 * Usually only the moved card changes; if there is no integer gap left between
 * its neighbours, the whole column is renumbered.
 */
export function placeCard(column: CardData[], id: string, beforeId: string | null): Placement[] {
  const found = column.findIndex((c) => c.id === beforeId)
  const index = found === -1 ? column.length : found
  const prev = column[index - 1]
  const next = column[index]

  if (!next) return [{ id, position: Math.max(Date.now(), (prev?.position ?? 0) + GAP) }]
  if (!prev) return [{ id, position: next.position - GAP }]
  if (next.position - prev.position >= 2) {
    return [{ id, position: Math.floor((prev.position + next.position) / 2) }]
  }

  const ids = column.map((c) => c.id)
  ids.splice(index, 0, id)
  return ids.map((cardId, i) => ({ id: cardId, position: column[0].position + i * GAP }))
}
