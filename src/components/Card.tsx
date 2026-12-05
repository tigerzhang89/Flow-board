import { useRef, useState } from 'react'
import type { CardData, Status } from '../types'
import { useTouchDrag } from '../hooks/useTouchDrag'
import { dueInfo } from '../lib/dates'
import { clearInsertion } from '../lib/dropTarget'

interface Props {
  card: CardData
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
  onTouchDrop: (id: string, status: Status, beforeId: string | null) => void
}

export default function Card({ card, onEdit, onDelete, onTouchDrop }: Props) {
  const [dragging, setDragging] = useState(false)
  // Native HTML5 drag is mouse-only; on touch it would fight the long-press drag.
  const [nativeDrag, setNativeDrag] = useState(true)
  const ref = useRef<HTMLElement>(null)
  useTouchDrag(ref, (status, beforeId) => onTouchDrop(card.id, status, beforeId), setDragging)
  const due = dueInfo(card)

  return (
    <article
      ref={ref}
      data-card-id={card.id}
      onPointerDown={(e) => setNativeDrag(e.pointerType === 'mouse')}
      className={`card${dragging ? ' dragging' : ''}`}
      draggable={nativeDrag}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', card.id)
        e.dataTransfer.effectAllowed = 'move'
        setDragging(true)
      }}
      onDragEnd={() => {
        setDragging(false)
        clearInsertion()
      }}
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
      <div className={`due ${due.tone}`}>{due.label}</div>
    </article>
  )
}
