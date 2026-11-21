import { useState } from 'react'
import type { CardData } from '../types'

interface Props {
  card: CardData
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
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

export default function Card({ card, onEdit, onDelete }: Props) {
  const [dragging, setDragging] = useState(false)
  const overdue =
    card.status !== 'done' && card.dueDate && card.dueDate < new Date().toLocaleDateString('en-CA')

  return (
    <article
      className={`card${dragging ? ' dragging' : ''}`}
      draggable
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
