import { useCallback, useEffect, useState } from 'react'
import { COLUMNS, type CardData, type Status } from '../types'
import Column from './Column'
import CardModal from './CardModal'
import { createCard, fetchCards, moveCardTo, removeCard, updateCard, type CardInput } from '../lib/cardsApi'

type ModalState = { mode: 'closed' } | { mode: 'new' } | { mode: 'edit'; card: CardData }

export default function Board() {
  const [cards, setCards] = useState<CardData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>({ mode: 'closed' })

  const reload = useCallback(async () => {
    try {
      setCards(await fetchCards())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load cards')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // Optimistic update; on failure show the error and resync from the server.
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      void reload()
    }
  }

  const moveCard = (id: string, status: Status) => {
    const card = cards.find((c) => c.id === id)
    if (!card || card.status === status) return
    setCards((prev) => [...prev.filter((c) => c.id !== id), { ...card, status }])
    void run(() => moveCardTo(id, status))
  }

  const saveCard = async (data: CardInput, existing?: CardData) => {
    setModal({ mode: 'closed' })
    if (existing) {
      setCards((prev) => prev.map((c) => (c.id === existing.id ? { ...c, ...data } : c)))
      await run(() => updateCard(existing.id, data))
    } else {
      await run(async () => {
        const created = await createCard(data)
        setCards((prev) => [...prev, created])
      })
    }
  }

  const deleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id))
    setModal({ mode: 'closed' })
    void run(() => removeCard(id))
  }

  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setModal({ mode: 'new' })}>
          + Add card
        </button>
      </div>
      {error && (
        <div className="error" role="alert">
          {error} <button className="icon-btn" onClick={() => setError(null)}>×</button>
        </div>
      )}
      {loading && <p>Loading…</p>}
      <main className="board">
        {COLUMNS.map((col) => (
          <Column
            key={col.id}
            status={col.id}
            label={col.label}
            cards={cards.filter((c) => c.status === col.id)}
            onDropCard={moveCard}
            onEdit={(card) => setModal({ mode: 'edit', card })}
            onDelete={deleteCard}
          />
        ))}
      </main>
      {modal.mode !== 'closed' && (
        <CardModal
          card={modal.mode === 'edit' ? modal.card : undefined}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setModal({ mode: 'closed' })}
        />
      )}
    </>
  )
}
