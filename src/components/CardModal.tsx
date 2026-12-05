import { useEffect, useState, type FormEvent } from 'react'
import { COLUMNS, PRIORITIES, type CardData, type Priority, type Status } from '../types'
import type { CardInput } from '../lib/cardsApi'

export type CardForm = CardInput & { status: Status }

interface Props {
  card?: CardData
  initialStatus: Status
  assignees: string[]
  onSave: (data: CardForm, existing?: CardData) => Promise<void>
  onDelete: (id: string) => void
  onClose: () => void
}

export default function CardModal({ card, initialStatus, assignees, onSave, onDelete, onClose }: Props) {
  const [initial] = useState<CardForm>({
    title: card?.title ?? '',
    assignee: card?.assignee ?? '',
    priority: card?.priority ?? 'Medium',
    dueDate: card?.dueDate ?? '',
    status: initialStatus,
  })
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const set = <K extends keyof CardForm>(key: K, value: CardForm[K]) => setForm((f) => ({ ...f, [key]: value }))
  const dirty = (Object.keys(initial) as (keyof CardForm)[]).some((k) => form[k] !== initial[k])

  // Used for Esc and outside clicks, which are easy to trigger by accident.
  const dismiss = () => {
    if (saving) return
    if (!dirty || window.confirm('Discard your changes?')) onClose()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismiss()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setFailed(false)
    try {
      await onSave({ ...form, title: form.title.trim(), assignee: form.assignee.trim() }, card)
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && dismiss()}>
      <form className="modal" role="dialog" aria-modal="true" onSubmit={submit}>
        <h2>{card ? 'Edit card' : 'New card'}</h2>
        <label>
          Title
          <input value={form.title} onChange={(e) => set('title', e.target.value)} required autoFocus />
        </label>
        <label>
          Assignee
          <input
            value={form.assignee}
            onChange={(e) => set('assignee', e.target.value)}
            list="assignee-names"
            required
          />
          <datalist id="assignee-names">
            {assignees.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </label>
        <label>
          Status
          <select value={form.status} onChange={(e) => set('status', e.target.value as Status)}>
            {COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} required />
        </label>
        {failed && (
          <div className="error" role="alert">
            Couldn't save. Your text is still here; check your connection and try again.
          </div>
        )}
        <div className="modal-actions">
          {card && (
            <button type="button" className="btn danger" disabled={saving} onClick={() => onDelete(card.id)}>
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}
