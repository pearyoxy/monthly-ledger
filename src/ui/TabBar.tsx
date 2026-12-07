export type TabId = 'entries' | 'summary' | 'settings'

export const TABS: ReadonlyArray<{ id: TabId; label: string; icon: string }> = [
  { id: 'entries', label: 'รายการ', icon: '📒' },
  { id: 'summary', label: 'สรุป', icon: '📊' },
  { id: 'settings', label: 'ตั้งค่า', icon: '⚙️' },
]

export function TabBar({ active, onSelect }: { active: TabId; onSelect: (id: TabId) => void }) {
  return (
    <nav className="tabbar" role="tablist" aria-label="เมนูหลัก">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === active}
          aria-label={t.label}
          className={t.id === active ? 'tab active' : 'tab'}
          onClick={() => onSelect(t.id)}
        >
          <span aria-hidden="true" className="tab-icon">
            {t.icon}
          </span>
          <span className="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
