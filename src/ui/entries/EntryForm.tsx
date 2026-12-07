import type { RefObject } from 'react'
import type { Category, Currency, Kind } from '../../db/schema'
import { formatDateGregorian } from '../../domain/dates'
import { categoriesForForm, type DraftErrors, type EntryDraft } from '../../domain/entryDraft'
import type { AmountError } from '../../domain/money'
import './entries.css'

const AMOUNT_MESSAGE: Record<AmountError, string> = {
  empty: 'ใส่จำนวนเงิน',
  nonPositive: 'จำนวนเงินต้องมากกว่า 0',
  decimals: 'ทศนิยมไม่เกิน 2 ตำแหน่ง',
  format: 'จำนวนเงินไม่ถูกต้อง ไม่ต้องใส่ตัวคั่นหลักพัน',
  tooLarge: 'จำนวนเงินไม่ถูกต้อง ไม่ต้องใส่ตัวคั่นหลักพัน',
}

const KINDS: ReadonlyArray<{ kind: Kind; label: string }> = [
  { kind: 'expense', label: 'รายจ่าย' },
  { kind: 'income', label: 'รายรับ' },
]

const CURRENCY_OPTIONS: readonly Currency[] = ['EUR', 'THB']

export interface EntryFormProps {
  open: boolean
  mode: 'new' | 'edit'
  draft: EntryDraft
  categories: readonly Category[]
  errors: DraftErrors
  saveFailed: boolean
  confirmingDelete: boolean
  /** The ＋ handler focuses this synchronously so iOS opens the keypad. */
  amountRef: RefObject<HTMLInputElement | null>
  sheetRef: RefObject<HTMLDivElement | null>
  onChange: (patch: Partial<EntryDraft>) => void
  onSave: () => void
  onClose: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}

/**
 * Bottom-sheet Entry form. It is always mounted; when closed it is moved
 * off-screen and made `inert` (not display:none) so the ＋ handler can focus
 * the amount input synchronously. Top to bottom: kind, Category grid, amount +
 * Currency, date, note — the grid sits above the amount so it stays visible
 * with the keypad open, and Save lives in the sheet header so it is always
 * reachable.
 */
export function EntryForm(p: EntryFormProps) {
  const { draft, errors } = p
  const choices = categoriesForForm(p.categories, draft.kind, draft.categoryId)

  return (
    <div
      ref={p.sheetRef}
      className={p.open ? 'sheet open' : 'sheet'}
      role="dialog"
      aria-modal={p.open}
      aria-label={p.mode === 'edit' ? 'แก้ไขรายการ' : 'รายการใหม่'}
      tabIndex={-1}
      inert={!p.open}
    >
      <header className="sheet-header">
        <button type="button" className="sheet-close" aria-label="ปิด" onClick={p.onClose}>
          ✕
        </button>
        <span className="sheet-title">{p.mode === 'edit' ? 'แก้ไขรายการ' : 'รายการใหม่'}</span>
        <button type="button" className="sheet-save" onClick={p.onSave}>
          บันทึก
        </button>
      </header>

      <div className="sheet-body">
        {p.saveFailed && (
          <p className="field-error" role="alert">
            บันทึกไม่สำเร็จ ลองอีกครั้ง
          </p>
        )}

        <div className="seg" role="group" aria-label="ประเภท">
          {KINDS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              className={`seg-btn kind-${kind}`}
              aria-pressed={draft.kind === kind}
              onClick={() => draft.kind !== kind && p.onChange({ kind, categoryId: null })}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="cat-grid" role="group" aria-label="หมวดหมู่">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              className="cat-btn"
              aria-label={c.name}
              aria-pressed={draft.categoryId === c.id}
              onClick={() => p.onChange({ categoryId: c.id })}
            >
              <span className="cat-icon" aria-hidden="true">{c.icon}</span>
              <span className="cat-name" aria-hidden="true">{c.name}</span>
            </button>
          ))}
        </div>
        {errors.category && (
          <p className="field-error" role="alert">
            เลือกหมวดหมู่
          </p>
        )}

        <div className="amount-row">
          <label className="field amount-field">
            <span className="field-label">จำนวนเงิน</span>
            <input
              ref={p.amountRef}
              className="amount-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0.00"
              value={draft.amountText}
              onChange={(e) => p.onChange({ amountText: e.target.value })}
            />
          </label>
          <div className="seg currency-seg" role="group" aria-label="สกุลเงิน">
            {CURRENCY_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                className="seg-btn"
                aria-pressed={draft.currency === c}
                onClick={() => p.onChange({ currency: c })}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {errors.amount && (
          <p className="field-error" role="alert">
            {AMOUNT_MESSAGE[errors.amount]}
          </p>
        )}

        <div className="field">
          <label className="field-label" htmlFor="entry-date">
            วันที่
          </label>
          <div className="date-row">
            <input
              id="entry-date"
              className="text-input"
              type="date"
              value={draft.date}
              onChange={(e) => e.target.value && p.onChange({ date: e.target.value })}
            />
            <span className="date-text">{formatDateGregorian(draft.date)}</span>
          </div>
        </div>
        {errors.date && (
          <p className="field-error" role="alert">
            วันที่ไม่ถูกต้อง
          </p>
        )}

        <label className="field">
          <span className="field-label">หมายเหตุ (ไม่บังคับ)</span>
          <input
            className="text-input"
            type="text"
            autoComplete="off"
            value={draft.note}
            onChange={(e) => p.onChange({ note: e.target.value })}
          />
        </label>

        {p.mode === 'edit' &&
          (p.confirmingDelete ? (
            <div className="confirm-box" role="alertdialog" aria-label="ยืนยันการลบ">
              <p>ลบรายการนี้ใช่หรือไม่?</p>
              <div className="confirm-actions">
                <button type="button" className="btn-plain" onClick={p.onCancelDelete}>
                  ยกเลิก
                </button>
                <button type="button" className="btn-danger" onClick={p.onConfirmDelete}>
                  ลบ
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn-danger-outline" onClick={p.onAskDelete}>
              ลบรายการ
            </button>
          ))}
      </div>
    </div>
  )
}
