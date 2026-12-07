import { addMonths, monthLabel, type MonthKey } from '../domain/dates'
import './monthNav.css'

/** Month header with ‹ › arrows. Shared by the Entries and Summary tabs. */
export function MonthNav({ month, onChange }: { month: MonthKey; onChange: (month: MonthKey) => void }) {
  return (
    <div className="month-nav">
      <button type="button" className="month-arrow" aria-label="เดือนก่อนหน้า" onClick={() => onChange(addMonths(month, -1))}>
        ‹
      </button>
      <h1 className="month-label" aria-live="polite">
        {monthLabel(month)}
      </h1>
      <button type="button" className="month-arrow" aria-label="เดือนถัดไป" onClick={() => onChange(addMonths(month, 1))}>
        ›
      </button>
    </div>
  )
}
