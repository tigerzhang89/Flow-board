import { supabase } from './supabase'
import type { CardData, Priority, Status } from '../types'

interface Row {
  id: string
  title: string
  assignee: string
  priority: Priority
  due_date: string
  status: Status
  position: number
}

const fromRow = (r: Row): CardData => ({
  id: r.id,
  title: r.title,
  assignee: r.assignee,
  priority: r.priority,
  dueDate: r.due_date,
  status: r.status,
  position: Number(r.position),
})

const COLUMNS_SELECTED = 'id,title,assignee,priority,due_date,status,position'

export type CardInput = Omit<CardData, 'id' | 'status' | 'position'>

export async function fetchCards(): Promise<CardData[]> {
  const { data, error } = await supabase
    .from('cards')
    .select(COLUMNS_SELECTED)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data as Row[]).map(fromRow)
}

export async function createCard(input: CardInput, status: Status): Promise<CardData> {
  const { data, error } = await supabase
    .from('cards')
    .insert({
      title: input.title,
      assignee: input.assignee,
      priority: input.priority,
      due_date: input.dueDate,
      status,
    })
    .select(COLUMNS_SELECTED)
    .single()
  if (error) throw error
  return fromRow(data as Row)
}

export async function updateCard(id: string, input: CardInput): Promise<void> {
  const { error } = await supabase
    .from('cards')
    .update({
      title: input.title,
      assignee: input.assignee,
      priority: input.priority,
      due_date: input.dueDate,
    })
    .eq('id', id)
  if (error) throw error
}

export async function moveCardTo(id: string, status: Status, position: number): Promise<void> {
  const { error } = await supabase
    .from('cards')
    .update({ status, position })
    .eq('id', id)
  if (error) throw error
}

export async function removeCard(id: string): Promise<void> {
  const { error } = await supabase.from('cards').delete().eq('id', id)
  if (error) throw error
}
