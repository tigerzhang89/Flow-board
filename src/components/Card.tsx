import { useRef, useState } from 'react'
import type { CardData, Status } from '../types'
import { useTouchDrag } from '../hooks/useTouchDrag'

interface Props {
  card: CardData
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
  onTouchDrop: (id: string, status: Status) => void
}

function formatDate(d: string) {
  if (!d) return 'No due date'
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function Card({ card, onEdit, onDelete, onTouchDrop }: Props) {
  const [dragging, setDragging] = useState(false)
  // Native HTML5 drag is mouse-only; on touch it would fight the long-press drag.
  const [nativeDrag, setNativeDrag] = useState(true)
  const ref = useRef<HTMLElement>(null)
  useTouchDrag(ref, (status) => onTouchDrop(card.id, status), setDragging)
  const overdue =
    card.status !== 'done' && card.dueDate && card.dueDate < new Date().toLocaleDateString('en-CA')

  return (
    <article
      ref={ref}
      onPointerDown={(e) => setNativeDrag(e.pointerType === 'mouse')}
      className={`card${dragging ? ' dragging' : ''}`}
      draggable={nativeDrag}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', card.id)
        e.dataTransfer.effectAllowed = 'move'
        setDragging(true)
      }}
      onDragEnd={() => setDragging(false)}
      onClick={() => onEdit(card)}
    >
      <div className="card-top">
        <h3 className="card-title">{card.title}</h3>
        <button
          className="icon-btn"
          aria-label={`Delete ${card.title}`}
          onClick={(e) => {
            e.stopPropagation()
            onDelete(card.id)
          }}
        >
          ×
        </button>
      </div>
      <div className="card-meta">
        <span className={`badge ${card.priority.toLowerCase()}`}>{card.priority}</span>
        <span className="assignee">👤 {card.assignee}</span>
      </div>
      <div className={`due${overdue ? ' overdue' : ''}`}>Due {formatDate(card.dueDate)}</div>
    </article>
  )
}
