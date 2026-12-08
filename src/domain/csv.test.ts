import { describe, expect, it } from 'vitest'
import type { Category, Entry } from '../db/schema'
import { CSV_HEADER, buildCsv, csvFileName, formatCsvAmount } from './csv'

const cats: Category[] = [
  { id: 'c-free', kind: 'income', name: 'ฟรีแลนซ์/งานเสริม', icon: '💻', hidden: false, order: 1 },
  { id: 'c-food', kind: 'expense', name: 'อาหาร', icon: '🍜', hidden: false, order: 3 },
  { id: 'c-odd', kind: 'expense', name: 'ค่า "พิเศษ", อื่นๆ', icon: '📦', hidden: true, order: 9 },
]

function entry(over: Partial<Entry>): Entry {
  return {
    id: crypto.randomUUID(),
    kind: 'expense',
    amountMinor: 1250,
    currency: 'EUR',
    categoryId: 'c-food',
    date: '2027-01-15',
    createdAt: 1,
    updatedAt: 1,
    ...over,
  }
}

/** Minimal RFC 4180 reader, used only to prove the writer's quoting round-trips. */
function readCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

describe('buildCsv', () => {
  it('starts with a UTF-8 BOM (bytes EF BB BF) followed by the header', () => {
    const csv = buildCsv([], cats)
    expect(csv.startsWith('﻿')).toBe(true)
    const bytes = new TextEncoder().encode(csv)
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(csv).toBe('﻿date,kind,amount,currency,category,note\r\n')
    expect(CSV_HEADER).toBe('date,kind,amount,currency,category,note')
  })

  it('writes one row per Entry, all Entries, in date then createdAt order, with CRLF line ends', () => {
    const csv = buildCsv(
      [
        entry({ date: '2027-02-01', createdAt: 5, amountMinor: 300 }),
        entry({ date: '2027-01-15', createdAt: 9, amountMinor: 200 }),
        entry({ date: '2027-01-15', createdAt: 2, amountMinor: 100 }),
        entry({ date: '2026-12-31', createdAt: 99, amountMinor: 50, currency: 'THB' }),
      ],
      cats,
    )
    const lines = csv.slice(1).split('\r\n')
    expect(lines).toEqual([
      'date,kind,amount,currency,category,note',
      '2026-12-31,expense,0.50,THB,อาหาร,',
      '2027-01-15,expense,1.00,EUR,อาหาร,',
      '2027-01-15,expense,2.00,EUR,อาหาร,',
      '2027-02-01,expense,3.00,EUR,อาหาร,',
      '',
    ])
  })

  it('keeps Thai text intact through UTF-8 encoding', () => {
    const csv = buildCsv(
      [entry({ kind: 'income', categoryId: 'c-free', amountMinor: 123456, currency: 'THB', note: 'ค่าแปลเอกสาร ๑๒๓ ภาษาไทย' })],
      cats,
    )
    const decoded = new TextDecoder('utf-8', { ignoreBOM: true }).decode(new TextEncoder().encode(csv))
    expect(decoded).toBe(csv)
    expect(csv).toContain('2027-01-15,income,1234.56,THB,ฟรีแลนซ์/งานเสริม,ค่าแปลเอกสาร ๑๒๓ ภาษาไทย\r\n')
  })

  it('quotes notes and names containing comma, quote or newline (RFC 4180) and leaves plain ones bare', () => {
    const notes = ['กาแฟ, ขนม', 'ร้าน "ป้าแดง"', 'บรรทัด 1\nบรรทัด 2', 'CR LF\r\nหลังขึ้นบรรทัด', 'ธรรมดา', '"', ',']
    const csv = buildCsv(
      notes.map((note, i) => entry({ note, createdAt: i, categoryId: i === 0 ? 'c-odd' : 'c-food' })),
      cats,
    )
    expect(csv).toContain(',"ค่า ""พิเศษ"", อื่นๆ","กาแฟ, ขนม"\r\n')
    expect(csv).toContain(',"ร้าน ""ป้าแดง"""\r\n')
    expect(csv).toContain(',"บรรทัด 1\nบรรทัด 2"\r\n')
    expect(csv).toContain(',อาหาร,ธรรมดา\r\n')
    const rows = readCsv(csv.slice(1))
    expect(rows).toHaveLength(1 + notes.length)
    expect(rows.every((r) => r.length === 6)).toBe(true)
    expect(rows.slice(1).map((r) => r[5])).toEqual(notes)
    expect(rows[1][4]).toBe('ค่า "พิเศษ", อื่นๆ')
  })

  it('leaves the category cell empty if the Category row is missing', () => {
    const csv = buildCsv([entry({ categoryId: 'gone' })], cats)
    expect(csv).toContain('2027-01-15,expense,12.50,EUR,,\r\n')
  })
})

describe('buildCsv formula injection guard', () => {
  it.each([
    ['=', '=1+1 ซื้อของ'],
    ['+', '+66 โทรหาแม่'],
    ['-', '-ค่าอาหาร'],
    ['@', '@ตลาดนัด'],
    ['tab', '\tค่าแท็กซี่'],
    ['CR', '\rค่าน้ำ'],
  ])('prefixes a single quote to a note starting with %s', (_label, note) => {
    const [, row] = readCsv(buildCsv([entry({ note })], cats))
    expect(row).toHaveLength(6)
    expect(row[5]).toBe("'" + note)
  })

  it.each(['=', '+', '-', '@', '\t', '\r'])('prefixes a Category name starting with %j', (ch) => {
    const odd: Category = { id: 'c-x', kind: 'expense', name: `${ch}หมวด`, icon: '📦', hidden: false, order: 1 }
    const [, row] = readCsv(buildCsv([entry({ categoryId: 'c-x', note: 'ปกติ' })], [odd]))
    expect(row[4]).toBe(`'${ch}หมวด`)
    expect(row[5]).toBe('ปกติ')
  })

  it('applies the prefix before RFC 4180 quoting', () => {
    const csv = buildCsv([entry({ note: '=SUM(A1,A2)' })], cats)
    expect(csv).toContain(`,"'=SUM(A1,A2)"\r\n`)
  })

  it('does not touch a note that merely contains a trigger character, or a Thai note', () => {
    for (const note of ['ซื้อ=ของ', 'a-b', 'โทร +66', 'ก@ข', 'กาแฟ']) {
      const [, row] = readCsv(buildCsv([entry({ note })], cats))
      expect(row[5]).toBe(note)
    }
  })

  it('does not alter date, kind, amount or currency (an Income is never prefixed, amounts have no sign)', () => {
    const [, row] = readCsv(
      buildCsv([entry({ kind: 'income', categoryId: 'c-free', amountMinor: 5, currency: 'THB', note: '=x' })], cats),
    )
    expect(row.slice(0, 4)).toEqual(['2027-01-15', 'income', '0.05', 'THB'])
  })
})

describe('formatCsvAmount', () => {
  it('is a plain decimal with 2 places, no separators or currency sign', () => {
    expect(formatCsvAmount(123456)).toBe('1234.56')
    expect(formatCsvAmount(1250)).toBe('12.50')
    expect(formatCsvAmount(100)).toBe('1.00')
    expect(formatCsvAmount(5)).toBe('0.05')
    expect(formatCsvAmount(1)).toBe('0.01')
    expect(formatCsvAmount(123456789)).toBe('1234567.89')
    expect(formatCsvAmount(Number.MAX_SAFE_INTEGER)).toBe('90071992547409.91')
  })
})

describe('csvFileName', () => {
  it('uses the local date', () => {
    expect(csvFileName(new Date(2027, 0, 1, 0, 30))).toBe('monthly-ledger-2027-01-01.csv')
  })
})
