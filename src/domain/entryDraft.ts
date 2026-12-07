import type { Category, Currency, Entry, Kind } from '../db/schema'
import { isValidDateString } from './dates'
import { formatAmountInput, parseAmount, type AmountError } from './money'

/** What the Entry form edits: raw text for the amount, ids for the rest. */
export interface EntryDraft {
  kind: Kind
  amountText: string
  currency: Currency
  categoryId: string | null
  /** Local YYYY-MM-DD. */
  date: string
  note: string
}

/** A validated Entry ready to be stored (id/createdAt/updatedAt are added by the db layer). */
export interface EntryInput {
  kind: Kind
  amountMinor: number
  currency: Currency
  categoryId: string
  date: string
  note?: string
}

export interface DraftErrors {
  amount?: AmountError
  category?: 'missing'
  date?: 'invalid'
}

/** New-Entry defaults: Expense, `lastCurrency` (EUR if none), today. */
export function newDraft(opts: { lastCurrency: Currency | undefined; today: string }): EntryDraft {
  return {
    kind: 'expense',
    amountText: '',
    currency: opts.lastCurrency ?? 'EUR',
    categoryId: null,
    date: opts.today,
    note: '',
  }
}

export function draftFromEntry(entry: Entry): EntryDraft {
  return {
    kind: entry.kind,
    amountText: formatAmountInput(entry.amountMinor),
    currency: entry.currency,
    categoryId: entry.categoryId,
    date: entry.date,
    note: entry.note ?? '',
  }
}

/**
 * Categories offered in the form: of the chosen kind, not hidden, in display
 * order — plus the currently selected one even if hidden (editing an Entry
 * that uses a hidden Category).
 */
export function categoriesForForm(categories: readonly Category[], kind: Kind, selectedId?: string | null): Category[] {
  return categories
    .filter((c) => c.kind === kind && (!c.hidden || c.id === selectedId))
    .sort((a, b) => a.order - b.order)
}

export type ValidateResult = { ok: true; value: EntryInput } | { ok: false; errors: DraftErrors }

export function validateDraft(draft: EntryDraft, categories: readonly Category[]): ValidateResult {
  const errors: DraftErrors = {}

  const amount = parseAmount(draft.amountText)
  if (!amount.ok) errors.amount = amount.reason

  const category = categories.find((c) => c.id === draft.categoryId)
  if (!category || category.kind !== draft.kind) errors.category = 'missing'

  if (!isValidDateString(draft.date)) errors.date = 'invalid'

  if (Object.keys(errors).length > 0 || !amount.ok || !category) return { ok: false, errors }

  const value: EntryInput = {
    kind: draft.kind,
    amountMinor: amount.minor,
    currency: draft.currency,
    categoryId: category.id,
    date: draft.date,
  }
  const note = draft.note.trim()
  if (note !== '') value.note = note
  return { ok: true, value }
}

export interface DayGroup {
  date: string
  entries: Entry[]
}

/** Groups by day, newest day first; within a day newest `createdAt` first. */
export function groupEntriesByDay(entries: readonly Entry[]): DayGroup[] {
  const sorted = [...entries].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))
  const groups: DayGroup[] = []
  for (const e of sorted) {
    const last = groups[groups.length - 1]
    if (last && last.date === e.date) last.entries.push(e)
    else groups.push({ date: e.date, entries: [e] })
  }
  return groups
}
