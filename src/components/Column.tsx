import { useState, type DragEvent } from 'react'
import type { CardData, Status } from '../types'
import Card from './Card'

interface Props {
  status: Status
  label: string
  cards: CardData[]
  onDropCard: (id: string, status: Status) => void
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
}

export default function Column({ status, label, cards, onDropCard, onEdit, onDelete }: Props) {
  const [over, setOver] = useState(false)

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
    setOver(false)
    const id = e.dataTransfer.getData('text/plain')
    if (id) onDropCard(id, status)
  }

  return (
    <section
      className={`column${over ? ' drag-over' : ''}`}
      data-testid={`column-${status}`}
      data-status={status}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (!over) setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={handleDrop}
    >
      <h2 className="column-title">
        {label} <span className="count">{cards.length}</span>
      </h2>
      <div className="card-list">
        {cards.map((card) => (
          <Card key={card.id} card={card} onEdit={onEdit} onDelete={onDelete} onTouchDrop={onDropCard} />
        ))}
      </div>
    </section>
  )
}
