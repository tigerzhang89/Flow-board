import { useState, type DragEvent } from 'react'
import type { CardData, Status } from '../types'
import Card from './Card'
import { beforeIdAt, clearInsertion, showInsertion } from '../lib/dropTarget'

interface Props {
  status: Status
  label: string
  cards: CardData[]
  total: number
  loading: boolean
  emptyText: string
  onAdd: (status: Status) => void
  onDropCard: (id: string, status: Status, beforeId: string | null) => void
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
}

export default function Column(props: Props) {
  const { status, label, cards, total, loading, emptyText, onAdd, onDropCard, onEdit, onDelete } = props
  const [over, setOver] = useState(false)

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
    setOver(false)
    const beforeId = beforeIdAt(e.currentTarget, e.clientY)
    clearInsertion()
    const id = e.dataTransfer.getData('text/plain')
    if (id) onDropCard(id, status, beforeId)
  }

  return (
    <section
      className={`column${over ? ' drag-over' : ''}`}
      data-testid={`column-${status}`}
      data-status={status}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        showInsertion(e.currentTarget, e.clientY)
        if (!over) setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOver(false)
          clearInsertion()
        }
      }}
      onDrop={handleDrop}
    >
      <h2 className="column-title">
        {label}
        {!loading && <span className="count">{cards.length === total ? total : `${cards.length} / ${total}`}</span>}
      </h2>
      <div className="card-list">
        {loading && <div className="skeleton" />}
        {!loading && cards.length === 0 && emptyText && <p className="empty">{emptyText}</p>}
        {cards.map((card) => (
          <Card key={card.id} card={card} onEdit={onEdit} onDelete={onDelete} onTouchDrop={onDropCard} />
        ))}
      </div>
      <button className="add-in-column" onClick={() => onAdd(status)}>
        + Add card
      </button>
    </section>
  )
}
