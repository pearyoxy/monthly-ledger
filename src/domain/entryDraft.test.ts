import { describe, expect, it } from 'vitest'
import type { Category, Entry } from '../db/schema'
import { categoriesForForm, draftFromEntry, groupEntriesByDay, newDraft, validateDraft } from './entryDraft'

const cat = (id: string, kind: 'income' | 'expense', hidden = false, order = 0): Category => ({
  id,
  kind,
  name: id,
  icon: '📦',
  hidden,
  order,
})

describe('newDraft', () => {
  it('defaults to Expense, today, EUR when there is no lastCurrency', () => {
    expect(newDraft({ lastCurrency: undefined, today: '2027-01-02' })).toEqual({
      kind: 'expense',
      amountText: '',
      currency: 'EUR',
      categoryId: null,
      date: '2027-01-02',
      note: '',
    })
  })

  it('uses lastCurrency when present', () => {
    expect(newDraft({ lastCurrency: 'THB', today: '2027-01-02' }).currency).toBe('THB')
  })
})

describe('categoriesForForm', () => {
  const all = [
    cat('a', 'expense', false, 1),
    cat('b', 'income', false, 0),
    cat('c', 'expense', true, 2),
    cat('d', 'expense', false, 3),
  ]

  it('filters by kind and excludes hidden Categories', () => {
    expect(categoriesForForm(all, 'expense').map((c) => c.id)).toEqual(['a', 'd'])
    expect(categoriesForForm(all, 'income').map((c) => c.id)).toEqual(['b'])
  })

  it('still includes a hidden Category that is currently selected', () => {
    expect(categoriesForForm(all, 'expense', 'c').map((c) => c.id)).toEqual(['a', 'c', 'd'])
  })

  it('does not include a selected hidden Category of the other kind', () => {
    expect(categoriesForForm(all, 'income', 'c').map((c) => c.id)).toEqual(['b'])
  })
})

describe('validateDraft', () => {
  const cats = [cat('food', 'expense'), cat('salary', 'income'), cat('old', 'expense', true)]
  const base = { ...newDraft({ lastCurrency: 'EUR', today: '2027-01-02' }), amountText: '12,5', categoryId: 'food' }

  it('produces an Entry input in minor units', () => {
    expect(validateDraft(base, cats)).toEqual({
      ok: true,
      value: { kind: 'expense', amountMinor: 1250, currency: 'EUR', categoryId: 'food', date: '2027-01-02' },
    })
  })

  it('trims the note and omits it when empty', () => {
    const r = validateDraft({ ...base, note: '  กาแฟ  ' }, cats)
    expect(r.ok && r.value.note).toBe('กาแฟ')
    const r2 = validateDraft({ ...base, note: '   ' }, cats)
    expect(r2.ok && 'note' in r2.value).toBe(false)
  })

  it('reports an invalid amount', () => {
    const r = validateDraft({ ...base, amountText: '0' }, cats)
    expect(r).toEqual({ ok: false, errors: { amount: 'nonPositive' } })
  })

  it('requires a Category of the same kind', () => {
    expect(validateDraft({ ...base, categoryId: null }, cats)).toEqual({ ok: false, errors: { category: 'missing' } })
    expect(validateDraft({ ...base, categoryId: 'salary' }, cats)).toEqual({ ok: false, errors: { category: 'missing' } })
    expect(validateDraft({ ...base, categoryId: 'nope' }, cats)).toEqual({ ok: false, errors: { category: 'missing' } })
  })

  it('accepts a hidden Category (editing an Entry that already uses it)', () => {
    expect(validateDraft({ ...base, categoryId: 'old' }, cats).ok).toBe(true)
  })

  it('reports an invalid date', () => {
    expect(validateDraft({ ...base, date: '2027-02-30' }, cats)).toEqual({ ok: false, errors: { date: 'invalid' } })
  })

  it('reports all errors together', () => {
    expect(validateDraft({ ...base, amountText: '', categoryId: null }, cats)).toEqual({
      ok: false,
      errors: { amount: 'empty', category: 'missing' },
    })
  })
})

describe('draftFromEntry', () => {
  it('round-trips an Entry into form fields', () => {
    const entry: Entry = {
      id: '1',
      kind: 'income',
      amountMinor: 123456,
      currency: 'THB',
      categoryId: 'salary',
      date: '2027-01-05',
      note: 'x',
      createdAt: 1,
      updatedAt: 1,
    }
    expect(draftFromEntry(entry)).toEqual({
      kind: 'income',
      amountText: '1234.56',
      currency: 'THB',
      categoryId: 'salary',
      date: '2027-01-05',
      note: 'x',
    })
    expect(draftFromEntry({ ...entry, note: undefined }).note).toBe('')
  })
})

describe('groupEntriesByDay', () => {
  const mk = (id: string, date: string, createdAt: number): Entry => ({
    id,
    kind: 'expense',
    amountMinor: 100,
    currency: 'EUR',
    categoryId: 'x',
    date,
    createdAt,
    updatedAt: createdAt,
  })

  it('groups by day, newest day first, newest createdAt first within a day', () => {
    const groups = groupEntriesByDay([
      mk('a', '2027-01-03', 10),
      mk('b', '2027-01-05', 20),
      mk('c', '2027-01-03', 30),
      mk('d', '2027-01-05', 5),
      mk('e', '2027-01-04', 1),
    ])
    expect(groups.map((g) => [g.date, g.entries.map((x) => x.id)])).toEqual([
      ['2027-01-05', ['b', 'd']],
      ['2027-01-04', ['e']],
      ['2027-01-03', ['c', 'a']],
    ])
  })

  it('returns no groups for no Entries', () => {
    expect(groupEntriesByDay([])).toEqual([])
  })
})
