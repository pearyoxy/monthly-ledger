/**
 * CSV Export (pure). A spreadsheet-readable list of Entries; it cannot be
 * restored from (that is what a Backup is for — see GLOSSARY.md).
 *
 * - UTF-8 with BOM (so Excel detects UTF-8 and Thai text is intact).
 * - Columns: date,kind,amount,currency,category,note
 *   date: the Entry's local YYYY-MM-DD; kind: `income` | `expense`;
 *   amount: unsigned plain decimal with 2 places (`1234.56`), the sign is in
 *   `kind`; currency: `EUR` | `THB`; category: the Category's Thai name;
 *   note: the note or empty.
 *   category and note starting with = + - @ tab or CR get a leading ' (formula
 *   injection guard); the other columns are never altered.
 * - One row per Entry, all Entries, oldest date first (then createdAt).
 * - RFC 4180: CRLF line ends; a cell containing a comma, quote, CR or LF is
 *   wrapped in quotes with inner quotes doubled.
 */
import type { Category, Entry } from '../db/schema'
import { todayLocal } from './dates'

export const CSV_MIME = 'text/csv'
export const CSV_HEADER = 'date,kind,amount,currency,category,note'

const BOM = '﻿'
const EOL = '\r\n'

export function formatCsvAmount(amountMinor: number): string {
  const units = Math.floor(amountMinor / 100)
  const cents = amountMinor % 100
  return `${units}.${String(cents).padStart(2, '0')}`
}

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/**
 * Spreadsheet formula injection guard for free-text cells (category, note): a
 * value starting with `=`, `+`, `-`, `@`, tab or CR gets a leading `'` so Excel
 * and Numbers show it as text instead of evaluating it. Applied before quoting.
 */
function textCell(value: string): string {
  return cell(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value)
}

export function buildCsv(entries: readonly Entry[], categories: readonly Category[]): string {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const sorted = [...entries].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt,
  )
  const rows = sorted.map((e) =>
    [
      cell(e.date),
      cell(e.kind),
      cell(formatCsvAmount(e.amountMinor)),
      cell(e.currency),
      textCell(names.get(e.categoryId) ?? ''),
      textCell(e.note ?? ''),
    ].join(','),
  )
  return BOM + [CSV_HEADER, ...rows].map((r) => r + EOL).join('')
}

/** `monthly-ledger-YYYY-MM-DD.csv`, local date. */
export function csvFileName(at: Date): string {
  return `monthly-ledger-${todayLocal(at)}.csv`
}
