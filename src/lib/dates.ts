import type { CardData } from '../types'

const short = (d: Date) =>
  d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  })

export function dueInfo({ dueDate, status }: CardData): { label: string; tone: '' | 'overdue' | 'soon' } {
  if (!dueDate) return { label: 'No due date', tone: '' }
  const [y, m, d] = dueDate.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (status === 'done') return { label: `Due ${short(date)}`, tone: '' }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  // round, because a daylight-saving day is not exactly 24 hours
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (days < 0) {
    return { label: `Overdue ${-days} ${days === -1 ? 'day' : 'days'} · ${short(date)}`, tone: 'overdue' }
  }
  if (days === 0) return { label: 'Due today', tone: 'soon' }
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon' }
  return { label: `Due ${short(date)}`, tone: '' }
}
