/** The card the pointer is above the middle of, ignoring the one being dragged. */
export function beforeIdAt(column: HTMLElement, y: number): string | null {
  for (const el of column.querySelectorAll<HTMLElement>('[data-card-id]:not(.dragging)')) {
    const rect = el.getBoundingClientRect()
    if (y < rect.top + rect.height / 2) return el.dataset.cardId ?? null
  }
  return null
}

export function clearInsertion() {
  document
    .querySelectorAll('.insert-before, .insert-end')
    .forEach((el) => el.classList.remove('insert-before', 'insert-end'))
}

/** Draws the insertion line where a drop at height `y` would land. */
export function showInsertion(column: HTMLElement | null, y: number) {
  clearInsertion()
  if (!column) return
  const id = beforeIdAt(column, y)
  if (id) column.querySelector(`[data-card-id="${id}"]`)?.classList.add('insert-before')
  else column.querySelector('.card-list')?.classList.add('insert-end')
}
