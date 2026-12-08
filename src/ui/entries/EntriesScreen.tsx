import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { listCategories } from '../../db/categories'
import { addEntry, deleteEntry, listEntriesForMonth, updateEntry } from '../../db/entries'
import { getMeta } from '../../db/meta'
import type { Category, Entry } from '../../db/schema'
import { dayHeading, addMonths, todayLocal } from '../../domain/dates'
import {
  draftFromEntry,
  groupEntriesByDay,
  newDraft,
  validateDraft,
  type DraftErrors,
  type EntryDraft,
} from '../../domain/entryDraft'
import { formatMoney } from '../../domain/money'
import { totalsByCurrency } from '../../domain/totals'
import { MonthNav } from '../MonthNav'
import { useCurrentMonth } from '../useCurrentMonth'
import { useHorizontalSwipe } from '../swipe'
import { BackupReminder } from '../backup/BackupReminder'
import { EntryForm } from './EntryForm'
import './entries.css'

interface SheetState {
  open: boolean
  editingId: string | null
  draft: EntryDraft
  errors: DraftErrors
  saveFailed: boolean
  confirmingDelete: boolean
}

const CLOSED: SheetState = {
  open: false,
  editingId: null,
  draft: newDraft({ lastCurrency: undefined, today: '1970-01-01' }),
  errors: {},
  saveFailed: false,
  confirmingDelete: false,
}

export function EntriesScreen() {
  const [month, setMonth] = useCurrentMonth()
  const entries = useLiveQuery(() => listEntriesForMonth(month), [month])
  const categories = useLiveQuery(() => listCategories(), [])
  const meta = useLiveQuery(() => getMeta(), [])

  const [sheet, setSheet] = useState<SheetState>(CLOSED)
  const amountRef = useRef<HTMLInputElement | null>(null)
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const saving = useRef(false)

  const swipe = useHorizontalSwipe((dir) => setMonth((m) => addMonths(m, dir === 'next' ? 1 : -1)))

  const openNew = () => {
    // iOS only opens the keypad when focus() happens synchronously inside the tap
    // handler. The sheet is always mounted but inert while closed, so lift inert
    // first (React would do it on the next render, which is too late).
    if (sheetRef.current) sheetRef.current.inert = false
    amountRef.current?.focus({ preventScroll: true })
    setSheet({
      open: true,
      editingId: null,
      draft: newDraft({ lastCurrency: meta?.lastCurrency, today: todayLocal() }),
      errors: {},
      saveFailed: false,
      confirmingDelete: false,
    })
  }

  const openEdit = (entry: Entry) => {
    if (sheetRef.current) sheetRef.current.inert = false
    sheetRef.current?.focus({ preventScroll: true })
    setSheet({
      open: true,
      editingId: entry.id,
      draft: draftFromEntry(entry),
      errors: {},
      saveFailed: false,
      confirmingDelete: false,
    })
  }

  const close = useCallback(() => {
    // dismiss the keypad
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setSheet((s) => ({ ...s, open: false, confirmingDelete: false }))
  }, [])

  // Escape closes the sheet (desktop / hardware keyboard).
  useEffect(() => {
    if (!sheet.open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet.open, close])

  const change = (patch: Partial<EntryDraft>) =>
    setSheet((s) => ({ ...s, draft: { ...s.draft, ...patch }, errors: {}, saveFailed: false }))

  const save = async () => {
    if (saving.current) return
    const result = validateDraft(sheet.draft, categories ?? [])
    if (!result.ok) {
      setSheet((s) => ({ ...s, errors: result.errors }))
      return
    }
    saving.current = true
    try {
      if (sheet.editingId) await updateEntry(sheet.editingId, result.value)
      else await addEntry(result.value)
      close()
    } catch {
      setSheet((s) => ({ ...s, saveFailed: true }))
    } finally {
      saving.current = false
    }
  }

  const remove = async () => {
    if (!sheet.editingId) return
    try {
      await deleteEntry(sheet.editingId)
      close()
    } catch {
      setSheet((s) => ({ ...s, saveFailed: true, confirmingDelete: false }))
    }
  }

  const byId = new Map<string, Category>((categories ?? []).map((c) => [c.id, c]))
  const totals = totalsByCurrency(entries ?? [])
  const groups = groupEntriesByDay(entries ?? [])

  return (
    <>
      <BackupReminder />
      <section className="entries-screen" {...swipe}>
        <MonthNav month={month} onChange={setMonth} />

        {entries && categories && (
          <>
            {totals.length > 0 && (
              <div className="totals-card" role="region" aria-label="สรุปเดือน">
                {totals.map((t) => (
                  <div key={t.currency} className="totals-block" role="group" aria-label={t.currency}>
                    <div className="totals-currency">{t.currency}</div>
                    <dl className="totals-grid">
                      <div>
                        <dt>รายรับ</dt>
                        <dd className="amount-income">{formatMoney(t.income, t.currency)}</dd>
                      </div>
                      <div>
                        <dt>รายจ่าย</dt>
                        <dd className="amount-expense">{formatMoney(t.expense, t.currency)}</dd>
                      </div>
                      <div>
                        <dt>คงเหลือ</dt>
                        <dd className={t.balance < 0 ? 'amount-expense' : undefined}>{formatMoney(t.balance, t.currency)}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            )}

            <div role="region" aria-label="รายการของเดือน">
              {groups.length === 0 ? (
                <div className="empty-month">
                  <p>ยังไม่มีรายการในเดือนนี้</p>
                  <p className="muted">แตะ ＋ เพื่อเพิ่มรายการ</p>
                </div>
              ) : (
                groups.map((g) => (
                  <div key={g.date} className="day-group">
                    <h2 className="day-heading">{dayHeading(g.date)}</h2>
                    {g.entries.map((e) => {
                      const cat = byId.get(e.categoryId)
                      return (
                        <button key={e.id} type="button" className="entry-row" onClick={() => openEdit(e)}>
                          <span className="entry-icon" aria-hidden="true">
                            {cat?.icon ?? '❔'}
                          </span>
                          <span className="entry-main">
                            <span className="entry-name">{cat?.name ?? 'ไม่พบหมวดหมู่'}</span>
                            {e.note && <span className="entry-note">{e.note}</span>}
                          </span>
                          <span className={e.kind === 'income' ? 'entry-amount amount-income' : 'entry-amount amount-expense'}>
                            {e.kind === 'income' ? '+' : ''}
                            {formatMoney(e.kind === 'income' ? e.amountMinor : -e.amountMinor, e.currency)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </section>

      <button type="button" className="fab" aria-label="เพิ่มรายการ" onClick={openNew}>
        <span aria-hidden="true">＋</span>
      </button>

      <EntryForm
        open={sheet.open}
        mode={sheet.editingId ? 'edit' : 'new'}
        draft={sheet.draft}
        categories={categories ?? []}
        errors={sheet.errors}
        saveFailed={sheet.saveFailed}
        confirmingDelete={sheet.confirmingDelete}
        amountRef={amountRef}
        sheetRef={sheetRef}
        onChange={change}
        onSave={save}
        onClose={close}
        onAskDelete={() => setSheet((s) => ({ ...s, confirmingDelete: true }))}
        onCancelDelete={() => setSheet((s) => ({ ...s, confirmingDelete: false }))}
        onConfirmDelete={remove}
      />
    </>
  )
}
