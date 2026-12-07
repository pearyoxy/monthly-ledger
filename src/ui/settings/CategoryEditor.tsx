import { useRef, useState, type FormEvent } from 'react'
import {
  addCategory,
  countEntriesInCategory,
  deleteCategory,
  updateCategory,
  type CategoryError,
} from '../../db/categories'
import type { Category, Kind } from '../../db/schema'
import { CATEGORY_ICONS } from '../../domain/categoryIcons'

const ERROR_TEXT: Record<CategoryError | 'noIcon' | 'failed', string> = {
  empty: 'ใส่ชื่อหมวดหมู่',
  duplicate: 'มีหมวดหมู่ชื่อนี้อยู่แล้ว',
  noIcon: 'เลือกไอคอน',
  badIcon: 'เลือกไอคอน',
  notFound: 'ไม่พบหมวดหมู่นี้',
  failed: 'บันทึกไม่สำเร็จ ลองอีกครั้ง',
}

type Confirm = { used: boolean } | null

interface Props {
  kind: Kind
  /** Present when editing an existing Category; absent when adding. */
  category?: Category
  onClose: () => void
}

/** Inline editor for adding a Category or editing (rename / icon / delete) an existing one. */
export function CategoryEditor({ kind, category, onClose }: Props) {
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState<string | null>(category?.icon ?? null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const busy = useRef(false)

  async function guarded(action: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    try {
      await action()
    } catch {
      setError(ERROR_TEXT.failed)
    } finally {
      busy.current = false
    }
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    return guarded(async () => {
      setError(null)
      if (icon === null) {
        // Report an empty name first; it is the more basic mistake.
        setError(name.trim() === '' ? ERROR_TEXT.empty : ERROR_TEXT.noIcon)
        return
      }
      const result = category
        ? await updateCategory(category.id, { name, icon })
        : await addCategory({ kind, name, icon })
      if (result.ok) onClose()
      else setError(ERROR_TEXT[result.error])
    })
  }

  const askDelete = () =>
    guarded(async () => {
      if (!category) return
      setConfirm({ used: (await countEntriesInCategory(category.id)) > 0 })
    })

  const confirmDelete = () =>
    guarded(async () => {
      if (!category) return
      await deleteCategory(category.id)
      onClose()
    })

  return (
    <div className="cm-editor" role="group" aria-label="ตัวแก้ไขหมวดหมู่">
      <form onSubmit={save} noValidate>
        <label className="cm-field">
          <span>ชื่อ</span>
          <input
            type="text"
            value={name}
            autoFocus={!category}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
          />
        </label>

        <div className="cm-icons" role="group" aria-label="ไอคอน">
          {CATEGORY_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              className="cm-icon-btn"
              aria-pressed={icon === i}
              onClick={() => {
                setIcon(i)
                setError(null)
              }}
            >
              {i}
            </button>
          ))}
        </div>

        {error && (
          <p className="cm-error" role="alert">
            {error}
          </p>
        )}

        <div className="cm-actions">
          <button type="submit" className="btn cm-save">
            บันทึก
          </button>
          <button type="button" className="btn" onClick={onClose}>
            ยกเลิก
          </button>
        </div>
      </form>

      {category &&
        (confirm ? (
          <div className="cm-confirm" role="alertdialog" aria-label="ยืนยันการลบหมวดหมู่">
            <p>
              {confirm.used
                ? `“${category.name}” มีรายการอยู่ จะซ่อนไม่ให้เลือกในรายการใหม่ (รายการเดิมไม่เปลี่ยน)`
                : `ลบ “${category.name}” ใช่หรือไม่?`}
            </p>
            <div className="cm-actions">
              <button type="button" className="btn cm-danger" onClick={confirmDelete}>
                {confirm.used ? 'ซ่อน' : 'ลบ'}
              </button>
              <button type="button" className="btn" onClick={() => setConfirm(null)}>
                ยกเลิก
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn cm-danger-outline" onClick={askDelete}>
            ลบหมวดหมู่
          </button>
        ))}
    </div>
  )
}
