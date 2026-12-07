import type { Currency } from '../../db/schema'
import { formatMoney } from '../../domain/money'
import type { BreakdownRow } from '../../domain/summary'

/** Distinct, colour-blind-friendly-ish fills; the legend swatch carries the mapping. Cycles past 10. */
export const SLICE_COLORS = [
  '#0f766e',
  '#d97706',
  '#6d28d9',
  '#be185d',
  '#2563eb',
  '#65a30d',
  '#b91c1c',
  '#0891b2',
  '#a16207',
  '#475569',
] as const

export const sliceColor = (index: number) => SLICE_COLORS[index % SLICE_COLORS.length]

const SIZE = 160
const R = 58
const STROKE = 28
const C = 2 * Math.PI * R

/** Hand-drawn SVG donut of Expense by Category; one stroked circle per slice. */
export function DonutChart({ rows, currency }: { rows: readonly BreakdownRow[]; currency: Currency }) {
  const total = rows.reduce((a, r) => a + r.amountMinor, 0)
  const gap = rows.length > 1 ? 1.5 : 0
  let start = 0
  return (
    <svg
      className="donut"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={`รายจ่ายตามหมวดหมู่ ${formatMoney(total, currency)}`}
    >
      <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
        {rows.map((r, i) => {
          const len = (r.amountMinor / total) * C
          const el = (
            <circle
              key={r.categoryId}
              data-segment={r.categoryId}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={sliceColor(i)}
              strokeWidth={STROKE}
              strokeDasharray={`${Math.max(len - gap, 0.5)} ${C}`}
              strokeDashoffset={-start}
            >
              <title>{`${r.name} ${formatMoney(r.amountMinor, currency)}`}</title>
            </circle>
          )
          start += len
          return el
        })}
      </g>
      <text x={SIZE / 2} y={SIZE / 2 + 4} textAnchor="middle" className="donut-total">
        {formatMoney(total, currency)}
      </text>
    </svg>
  )
}
