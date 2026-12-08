import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { listCategories } from '../../db/categories'
import { getMeta } from '../../db/meta'
import { listEntriesForWindow } from '../../db/summary'
import type { Currency } from '../../db/schema'
import { addMonths, monthOf } from '../../domain/dates'
import { formatMoney } from '../../domain/money'
import { SERIES_MONTHS, expenseBreakdown, monthSeries } from '../../domain/summary'
import { CURRENCIES, totalsForCurrency } from '../../domain/totals'
import { MonthNav } from '../MonthNav'
import { useCurrentMonth } from '../useCurrentMonth'
import { useHorizontalSwipe } from '../swipe'
import { BarChart, EXPENSE_COLOR, INCOME_COLOR } from './BarChart'
import { DonutChart, sliceColor } from './DonutChart'
import './summary.css'

export function SummaryScreen() {
  const [month, setMonth] = useCurrentMonth()
  const [chosen, setChosen] = useState<Currency | null>(null)

  const entries = useLiveQuery(() => listEntriesForWindow(month, SERIES_MONTHS), [month])
  const categories = useLiveQuery(() => listCategories(), [])
  // wrapped so "loaded, no lastCurrency" is distinguishable from "still loading"
  const prefs = useLiveQuery(async () => ({ lastCurrency: (await getMeta())?.lastCurrency }), [])

  const swipe = useHorizontalSwipe((dir) => setMonth((m) => addMonths(m, dir === 'next' ? 1 : -1)))

  const ready = entries && categories && prefs
  const currency: Currency = chosen ?? prefs?.lastCurrency ?? 'EUR'

  let body = null
  if (ready) {
    const monthEntries = entries.filter((e) => monthOf(e.date) === month)
    const hasEntries = monthEntries.some((e) => e.currency === currency)
    if (!hasEntries) {
      body = (
        <div className="empty-month">
          <p>{`ไม่มีรายการ ${currency} ในเดือนนี้`}</p>
        </div>
      )
    } else {
      const totals = totalsForCurrency(monthEntries, currency)
      const rows = expenseBreakdown(monthEntries, categories, currency)
      const series = monthSeries(entries, currency, month)
      body = (
        <>
          <div className="summary-card summary-figures" role="region" aria-label="สรุปเดือน">
            <dl className="summary-grid">
              <div>
                <dt>รายรับ</dt>
                <dd className="amount-income">{formatMoney(totals.income, currency)}</dd>
              </div>
              <div>
                <dt>รายจ่าย</dt>
                <dd className="amount-expense">{formatMoney(totals.expense, currency)}</dd>
              </div>
              <div>
                <dt>คงเหลือ</dt>
                <dd className={totals.balance < 0 ? 'amount-expense' : 'amount-income'}>
                  {formatMoney(totals.balance, currency)}
                </dd>
              </div>
            </dl>
          </div>

          <section className="summary-card" aria-labelledby="summary-donut-title">
            <h2 id="summary-donut-title">รายจ่ายตามหมวดหมู่</h2>
            {rows.length === 0 ? (
              <p className="muted summary-none">ไม่มีรายจ่ายในเดือนนี้</p>
            ) : (
              <>
                <DonutChart rows={rows} currency={currency} />
                <ul className="legend" aria-label="รายจ่ายตามหมวดหมู่">
                  {rows.map((r, i) => (
                    <li key={r.categoryId} className="legend-row">
                      <span className="legend-swatch" style={{ background: sliceColor(i) }} aria-hidden="true" />
                      <span className="legend-icon" aria-hidden="true">
                        {r.icon}
                      </span>
                      <span className="legend-name">{r.name}</span>
                      <span className="legend-amount">{formatMoney(r.amountMinor, currency)}</span>
                      <span className="legend-percent">{r.percent === 0 ? '<1%' : `${r.percent}%`}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="summary-card" aria-labelledby="summary-bars-title">
            <h2 id="summary-bars-title">รายรับ-รายจ่าย 6 เดือนล่าสุด</h2>
            <div className="bars-key" aria-hidden="true">
              <span>
                <i style={{ background: INCOME_COLOR }} />
                รายรับ
              </span>
              <span>
                <i style={{ background: EXPENSE_COLOR }} />
                รายจ่าย
              </span>
            </div>
            <BarChart points={series} currency={currency} />
          </section>
        </>
      )
    }
  }

  return (
    <section className="summary-screen" {...swipe}>
      <MonthNav month={month} onChange={setMonth} />
      <div className="currency-toggle" role="group" aria-label="สกุลเงิน">
        {CURRENCIES.map((c) => (
          <button key={c} type="button" aria-pressed={c === currency} onClick={() => setChosen(c)}>
            {c}
          </button>
        ))}
      </div>
      {body}
    </section>
  )
}
