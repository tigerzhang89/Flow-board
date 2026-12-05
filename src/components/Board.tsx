import { useCallback, useEffect, useRef, useState } from 'react'
import { COLUMNS, PRIORITIES, type CardData, type Status } from '../types'
import Column from './Column'
import CardModal, { type CardForm } from './CardModal'
import { createCard, fetchCards, moveCardTo, removeCard, updateCard } from '../lib/cardsApi'
import { placeCard } from '../lib/ordering'

type ModalState = { mode: 'closed' } | { mode: 'new'; status: Status } | { mode: 'edit'; card: CardData }
type ActionError = { message: string; retry: () => void }

const UNDO_MS = 6000
const HINT_KEY = 'flowboard-drag-hint-dismissed'

const byPosition = (a: CardData, b: CardData) => a.position - b.position

function shouldShowHint() {
  if (!window.matchMedia('(pointer: coarse)').matches) return false
  try {
    return !localStorage.getItem(HINT_KEY)
  } catch {
    return true
  }
}

export default function Board() {
  const [cards, setCards] = useState<CardData[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [actionError, setActionError] = useState<ActionError | null>(null)
  const [modal, setModal] = useState<ModalState>({ mode: 'closed' })
  const [pendingDelete, setPendingDelete] = useState<CardData | null>(null)
  const [query, setQuery] = useState('')
  const [assignee, setAssignee] = useState('')
  const [priority, setPriority] = useState('')
  const [hint, setHint] = useState(shouldShowHint)

  // Guards against a fetch overwriting changes that are still being saved.
  const writes = useRef(0)
  const version = useRef(0)
  const stale = useRef(false)

  const reload = useCallback(async function load(): Promise<void> {
    const startedAt = version.current
    try {
      const fresh = await fetchCards()
      if (writes.current > 0 || version.current !== startedAt) {
        // a save in flight reloads when it ends; one that already ended needs a refetch now
        if (writes.current > 0) stale.current = true
        else await load()
        return
      }
      setCards(fresh)
      setLoaded(true)
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  /** Runs a database write; resyncs afterwards if it failed or a fetch was skipped. */
  const write = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      writes.current++
      version.current++
      try {
        return await action()
      } catch (e) {
        stale.current = true
        throw e
      } finally {
        writes.current--
        version.current++
        if (writes.current === 0 && stale.current) {
          stale.current = false
          void reload()
        }
      }
    },
    [reload],
  )

  useEffect(() => {
    void reload()
  }, [reload])

  // Pick up other people's changes when you come back to the tab.
  const modalOpen = modal.mode !== 'closed'
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && !modalOpen && writes.current === 0) void reload()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [reload, modalOpen])

  const shown = cards.filter((c) => c.id !== pendingDelete?.id)
  const columnCards = (status: Status) => shown.filter((c) => c.status === status).sort(byPosition)

  const moveCard = (id: string, status: Status, beforeId: string | null) => {
    const card = shown.find((c) => c.id === id)
    if (!card || beforeId === id) return
    const current = columnCards(status)
    const others = current.filter((c) => c.id !== id)
    if (card.status === status) {
      const nextId = current[current.findIndex((c) => c.id === id) + 1]?.id ?? null
      if (nextId === beforeId) return // dropped where it already was
    }

    const placements = placeCard(others, id, beforeId)
    const apply = () => {
      setCards((prev) =>
        prev.map((c) => {
          const p = placements.find((x) => x.id === c.id)
          if (!p) return c
          return { ...c, position: p.position, status: c.id === id ? status : c.status }
        }),
      )
      setActionError(null)
      void write(async () => {
        for (const p of placements) {
          const target = p.id === id ? status : others.find((c) => c.id === p.id)!.status
          await moveCardTo(p.id, target, p.position)
        }
      }).catch(() => setActionError({ message: `Couldn't move “${card.title}”.`, retry: apply }))
    }
    apply()
  }

  // Throws on failure so the dialog can stay open with the typed text.
  const saveCard = async ({ status, ...data }: CardForm, existing?: CardData) => {
    if (!existing) {
      const created = await write(() => createCard(data, status))
      setCards((prev) => [...prev, created])
      if (!matches(created)) clearFilters() // don't let the new card be hidden
    } else {
      const position =
        status === existing.status
          ? existing.position
          : placeCard(columnCards(status), existing.id, null)[0].position
      await write(async () => {
        await updateCard(existing.id, data)
        if (status !== existing.status) await moveCardTo(existing.id, status, position)
      })
      setCards((prev) => prev.map((c) => (c.id === existing.id ? { ...c, ...data, status, position } : c)))
    }
    setModal({ mode: 'closed' })
  }

  const commitDelete = useCallback(
    (card: CardData) => {
      setPendingDelete((p) => (p?.id === card.id ? null : p))
      setCards((prev) => prev.filter((c) => c.id !== card.id))
      void write(() => removeCard(card.id)).catch(() =>
        setActionError({
          message: `Couldn't delete “${card.title}”.`,
          retry: () => {
            setActionError(null)
            commitDelete(card)
          },
        }),
      )
    },
    [write],
  )

  const deleteCard = (id: string) => {
    const card = cards.find((c) => c.id === id)
    if (!card) return
    if (pendingDelete) commitDelete(pendingDelete)
    setPendingDelete(card)
    setModal({ mode: 'closed' })
  }

  // The delete is only sent once the Undo window ends (or the page is closed).
  useEffect(() => {
    if (!pendingDelete) return
    const commit = () => commitDelete(pendingDelete)
    const timer = window.setTimeout(commit, UNDO_MS)
    window.addEventListener('pagehide', commit)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', commit)
    }
  }, [pendingDelete, commitDelete])

  const dismissHint = () => {
    setHint(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // storage unavailable: the hint just shows again next visit
    }
  }

  const assignees = [...new Set(shown.map((c) => c.assignee))].sort((a, b) => a.localeCompare(b))
  const filtering = Boolean(query.trim() || assignee || priority)
  const matches = (c: CardData) => {
    const q = query.trim().toLowerCase()
    return (
      (!q || c.title.toLowerCase().includes(q) || c.assignee.toLowerCase().includes(q)) &&
      (!assignee || c.assignee === assignee) &&
      (!priority || c.priority === priority)
    )
  }
  const clearFilters = () => {
    setQuery('')
    setAssignee('')
    setPriority('')
  }

  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => setModal({ mode: 'new', status: 'backlog' })}>
          + Add card
        </button>
        <input
          type="search"
          className="search"
          placeholder="Search cards"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">All assignees</option>
          {assignees.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        {filtering && (
          <button className="btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      {hint && (
        <div className="hint">
          Press and hold a card to drag it.
          <button className="btn" onClick={dismissHint}>
            Got it
          </button>
        </div>
      )}
      {loadError && (
        <div className="error" role="alert">
          <span>{loaded ? "Couldn't refresh the board." : "Couldn't load your cards."} Check your connection.</span>
          <button className="btn" onClick={() => void reload()}>
            Retry
          </button>
        </div>
      )}
      {actionError && (
        <div className="error" role="alert">
          <span>{actionError.message} Check your connection.</span>
          <span className="error-actions">
            <button className="btn" onClick={actionError.retry}>
              Retry
            </button>
            <button className="icon-btn" onClick={() => setActionError(null)}>
              ×
            </button>
          </span>
        </div>
      )}
      <main className="board">
        {COLUMNS.map((col) => {
          const all = columnCards(col.id)
          const visible = all.filter(matches)
          return (
            <Column
              key={col.id}
              status={col.id}
              label={col.label}
              cards={visible}
              total={all.length}
              loading={loading}
              emptyText={!loaded ? '' : all.length ? 'No matching cards' : 'No cards yet'}
              onAdd={(status) => setModal({ mode: 'new', status })}
              onDropCard={moveCard}
              onEdit={(card) => setModal({ mode: 'edit', card })}
              onDelete={deleteCard}
            />
          )
        })}
      </main>
      {pendingDelete && (
        <div className="toast" role="status">
          <span className="toast-text">Deleted “{pendingDelete.title}”</span>
          <button className="btn" onClick={() => setPendingDelete(null)}>
            Undo
          </button>
        </div>
      )}
      {modal.mode !== 'closed' && (
        <CardModal
          card={modal.mode === 'edit' ? modal.card : undefined}
          initialStatus={modal.mode === 'new' ? modal.status : modal.card.status}
          assignees={assignees}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setModal({ mode: 'closed' })}
        />
      )}
    </>
  )
}
