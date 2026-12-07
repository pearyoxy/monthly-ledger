import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { listCategories, moveCategory, unhideCategory } from '../../db/categories'
import type { Category, Kind } from '../../db/schema'
import { CategoryEditor } from './CategoryEditor'
import './categories.css'

const KINDS: ReadonlyArray<{ kind: Kind; label: string }> = [
  { kind: 'income', label: 'รายรับ' },
  { kind: 'expense', label: 'รายจ่าย' },
]

/** `id` set: editing that Category; `id` null: adding a new one at the end of `kind`. */
type Editing = { kind: Kind; id: string | null } | null

export function CategorySection() {
  const categories = useLiveQuery(() => listCategories(), [])
  const [editing, setEditing] = useState<Editing>(null)

  if (!categories) return <h2>หมวดหมู่</h2>

  const hidden = categories.filter((c) => c.hidden)
  const close = () => setEditing(null)

  return (
    <section className="card category-section" aria-label="หมวดหมู่">
      <h2>หมวดหมู่</h2>
      {KINDS.map(({ kind, label }) => {
        const visible = categories.filter((c) => c.kind === kind && !c.hidden)
        return (
          <section key={kind} className="cm-group" aria-labelledby={`cm-h-${kind}`}>
            <h3 id={`cm-h-${kind}`}>{label}</h3>
            <ul className="cm-list">
              {visible.map((c, i) => (
                <li key={c.id}>
                  {editing?.id === c.id ? (
                    <CategoryEditor key={c.id} kind={kind} category={c} onClose={close} />
                  ) : (
                    <CategoryRow
                      category={c}
                      isFirst={i === 0}
                      isLast={i === visible.length - 1}
                      onEdit={() => setEditing({ kind, id: c.id })}
                    />
                  )}
                </li>
              ))}
            </ul>
            {editing && editing.id === null && editing.kind === kind ? (
              <CategoryEditor kind={kind} onClose={close} />
            ) : (
              <button type="button" className="btn" onClick={() => setEditing({ kind, id: null })}>
                เพิ่มหมวดหมู่
              </button>
            )}
          </section>
        )
      })}

      {hidden.length > 0 && (
        <details className="cm-hidden">
          <summary>{`หมวดหมู่ที่ซ่อนอยู่ (${hidden.length})`}</summary>
          <ul className="cm-list">
            {hidden.map((c) => (
              <li key={c.id} className="cm-row">
                <span className="cm-name">
                  <span className="cm-emoji">{c.icon}</span> {c.name}
                  <span className="muted"> · {c.kind === 'income' ? 'รายรับ' : 'รายจ่าย'}</span>
                </span>
                <button
                  type="button"
                  className="cm-btn cm-unhide"
                  aria-label={`แสดงอีกครั้ง ${c.name}`}
                  onClick={() => void unhideCategory(c.id)}
                >
                  แสดงอีกครั้ง
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function CategoryRow(p: { category: Category; isFirst: boolean; isLast: boolean; onEdit: () => void }) {
  const { category: c } = p
  return (
    <div className="cm-row">
      <button type="button" className="cm-main" onClick={p.onEdit}>
        <span className="cm-emoji">{c.icon}</span> <span className="cm-name">{c.name}</span>{' '}
        <span className="cm-edit-hint">แก้ไข</span>
      </button>
      <button
        type="button"
        className="cm-btn"
        aria-label={`เลื่อนขึ้น ${c.name}`}
        disabled={p.isFirst}
        onClick={() => void moveCategory(c.id, 'up')}
      >
        ▲
      </button>
      <button
        type="button"
        className="cm-btn"
        aria-label={`เลื่อนลง ${c.name}`}
        disabled={p.isLast}
        onClick={() => void moveCategory(c.id, 'down')}
      >
        ▼
      </button>
    </div>
  )
}
