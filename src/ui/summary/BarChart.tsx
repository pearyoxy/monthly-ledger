import type { Currency } from '../../db/schema'
import { formatMoney } from '../../domain/money'
import { monthShortLabel, type MonthPoint } from '../../domain/summary'

const W = 358
const H = 210
const PAD_TOP = 22
const PAD_BOTTOM = 40
const PLOT_H = H - PAD_TOP - PAD_BOTTOM
const BAR_W = 20
const BAR_GAP = 4

export const INCOME_COLOR = '#15803d'
export const EXPENSE_COLOR = '#b91c1c'

/** Hand-drawn SVG bars: Income (green) and Expense (red) for each Month of one Currency. */
export function BarChart({ points, currency }: { points: readonly MonthPoint[]; currency: Currency }) {
  const max = Math.max(1, ...points.flatMap((p) => [p.income, p.expense]))
  const slot = W / points.length
  const baseY = PAD_TOP + PLOT_H
  const h = (v: number) => (v / max) * PLOT_H

  return (
    <svg className="bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="รายรับและรายจ่าย 6 เดือนล่าสุด">
      <line x1={0} x2={W} y1={PAD_TOP} y2={PAD_TOP} className="bars-grid" />
      <text x={0} y={PAD_TOP - 6} className="bars-max">
        {formatMoney(max, currency)}
      </text>
      <line x1={0} x2={W} y1={baseY} y2={baseY} className="bars-axis" />
      {points.map((p, i) => {
        const cx = slot * i + slot / 2
        // Gregorian year under the first bar and under every January
        const showYear = i === 0 || p.month.endsWith('-01')
        return (
          <g key={p.month}>
            <rect
              data-bar="income"
              x={cx - BAR_W - BAR_GAP / 2}
              y={baseY - h(p.income)}
              width={BAR_W}
              height={h(p.income)}
              rx={2}
              fill={INCOME_COLOR}
            >
              <title>{`รายรับ ${monthShortLabel(p.month)} ${p.month.slice(0, 4)} ${formatMoney(p.income, currency)}`}</title>
            </rect>
            <rect
              data-bar="expense"
              x={cx + BAR_GAP / 2}
              y={baseY - h(p.expense)}
              width={BAR_W}
              height={h(p.expense)}
              rx={2}
              fill={EXPENSE_COLOR}
            >
              <title>{`รายจ่าย ${monthShortLabel(p.month)} ${p.month.slice(0, 4)} ${formatMoney(p.expense, currency)}`}</title>
            </rect>
            <text data-month={p.month} x={cx} y={baseY + 16} textAnchor="middle" className="bars-month">
              {monthShortLabel(p.month)}
            </text>
            {showYear && (
              <text x={cx} y={baseY + 30} textAnchor="middle" className="bars-year">
                {p.month.slice(0, 4)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
