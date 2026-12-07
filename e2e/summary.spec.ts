import { expect, test, type Page } from '@playwright/test'

const URL_PATH = '/monthly-ledger/'
const SCREENSHOT = 'docs/plans/reports/2026-12-07-monthly-ledger-pwa/summary-390.png'

type Seed = { kind: 'income' | 'expense'; amount: number; currency: 'EUR' | 'THB'; category: string; date: string }

// Amounts in minor units. Several Months, both Currencies.
const SAMPLE: Seed[] = [
  // January 2027 (the selected Month), EUR
  { kind: 'income', amount: 240000, currency: 'EUR', category: 'เงินเดือน', date: '2027-01-01' },
  { kind: 'income', amount: 35000, currency: 'EUR', category: 'ฟรีแลนซ์/งานเสริม', date: '2027-01-12' },
  { kind: 'expense', amount: 75000, currency: 'EUR', category: 'ที่พัก/ค่าเช่า', date: '2027-01-02' },
  { kind: 'expense', amount: 41230, currency: 'EUR', category: 'อาหาร', date: '2027-01-05' },
  { kind: 'expense', amount: 18645, currency: 'EUR', category: 'ของใช้/ซูเปอร์มาร์เก็ต', date: '2027-01-07' },
  { kind: 'expense', amount: 20000, currency: 'EUR', category: 'ส่งเงินครอบครัว', date: '2027-01-08' },
  { kind: 'expense', amount: 12890, currency: 'EUR', category: 'ช้อปปิ้ง', date: '2027-01-09' },
  { kind: 'expense', amount: 9420, currency: 'EUR', category: 'บิล/ค่าน้ำไฟเน็ต', date: '2027-01-10' },
  { kind: 'expense', amount: 6380, currency: 'EUR', category: 'เดินทาง', date: '2027-01-11' },
  { kind: 'expense', amount: 5500, currency: 'EUR', category: 'บันเทิง', date: '2027-01-13' },
  { kind: 'expense', amount: 4200, currency: 'EUR', category: 'สุขภาพ', date: '2027-01-14' },
  { kind: 'expense', amount: 650, currency: 'EUR', category: 'ค่าธรรมเนียม', date: '2027-01-14' },
  // January 2027, THB
  { kind: 'income', amount: 5200000, currency: 'THB', category: 'รายได้อื่น', date: '2027-01-03' },
  { kind: 'expense', amount: 1250000, currency: 'THB', category: 'ที่พัก/ค่าเช่า', date: '2027-01-04' },
  { kind: 'expense', amount: 386000, currency: 'THB', category: 'อาหาร', date: '2027-01-06' },
  // earlier Months
  { kind: 'income', amount: 240000, currency: 'EUR', category: 'เงินเดือน', date: '2026-12-01' },
  { kind: 'expense', amount: 198000, currency: 'EUR', category: 'ที่พัก/ค่าเช่า', date: '2026-12-02' },
  { kind: 'expense', amount: 52000, currency: 'EUR', category: 'อาหาร', date: '2026-12-09' },
  { kind: 'income', amount: 240000, currency: 'EUR', category: 'เงินเดือน', date: '2026-11-01' },
  { kind: 'expense', amount: 150000, currency: 'EUR', category: 'ที่พัก/ค่าเช่า', date: '2026-11-02' },
  { kind: 'income', amount: 180000, currency: 'EUR', category: 'เงินเดือน', date: '2026-10-01' },
  { kind: 'expense', amount: 230000, currency: 'EUR', category: 'เดินทาง', date: '2026-10-20' },
  { kind: 'expense', amount: 88000, currency: 'EUR', category: 'อาหาร', date: '2026-09-15' },
  { kind: 'income', amount: 240000, currency: 'EUR', category: 'เงินเดือน', date: '2026-08-01' },
  { kind: 'expense', amount: 120000, currency: 'EUR', category: 'ที่พัก/ค่าเช่า', date: '2026-08-03' },
  { kind: 'income', amount: 4800000, currency: 'THB', category: 'รายได้อื่น', date: '2026-12-03' },
  { kind: 'expense', amount: 2100000, currency: 'THB', category: 'ที่พัก/ค่าเช่า', date: '2026-12-04' },
  { kind: 'expense', amount: 640000, currency: 'THB', category: 'อาหาร', date: '2026-10-04' },
]

async function seedSampleData(page: Page) {
  await page.evaluate(async (rows) => {
    const open = () =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('monthly-ledger')
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    const db = await open()
    const done = (tx: IDBTransaction) =>
      new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
    const cats = await new Promise<{ id: string; name: string }[]>((resolve, reject) => {
      const q = db.transaction('categories').objectStore('categories').getAll()
      q.onsuccess = () => resolve(q.result)
      q.onerror = () => reject(q.error)
    })
    const byName = new Map(cats.map((c) => [c.name, c.id]))
    const tx = db.transaction(['entries', 'meta'], 'readwrite')
    let t = 1_000
    for (const r of rows) {
      const categoryId = byName.get(r.category)
      if (!categoryId) throw new Error(`no category ${r.category}`)
      tx.objectStore('entries').put({
        id: crypto.randomUUID(),
        kind: r.kind,
        amountMinor: r.amount,
        currency: r.currency,
        categoryId,
        date: r.date,
        createdAt: t++,
        updatedAt: t,
      })
    }
    const metaStore = tx.objectStore('meta')
    const meta = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const g = metaStore.get('app')
      g.onsuccess = () => resolve(g.result)
      g.onerror = () => reject(g.error)
    })
    metaStore.put({ ...meta, lastCurrency: 'EUR' })
    await done(tx)
    db.close()
  }, SAMPLE)
}

test('Summary tab at 390x844 with sample data: figures, donut, bars, toggle, tap targets', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 15, 12, 0, 0))
  await page.goto(URL_PATH)
  await expect(page.getByText('ยังไม่มีรายการในเดือนนี้')).toBeVisible() // app started and seeded
  await seedSampleData(page)
  await page.goto(`${URL_PATH}#/summary`)
  await page.reload()

  await expect(page.getByRole('heading', { name: 'มกราคม 2027' })).toBeVisible()
  const eur = page.getByRole('button', { name: 'EUR', exact: true })
  const thb = page.getByRole('button', { name: 'THB', exact: true })
  await expect(eur).toHaveAttribute('aria-pressed', 'true')

  const figures = page.getByRole('region', { name: 'สรุปเดือน' })
  await expect(figures).toContainText('€2,750.00')
  await expect(figures).toContainText('€1,939.15') // Expense: 75000+41230+18645+20000+12890+9420+6380+5500+4200+650 minor
  await expect(figures).toContainText('€810.85') // balance
  await expect(page.getByRole('list', { name: 'รายจ่ายตามหมวดหมู่' }).getByRole('listitem')).toHaveCount(10)
  await expect(page.getByRole('img', { name: /รายรับและรายจ่าย 6 เดือนล่าสุด/ })).toBeVisible()

  // tap targets
  for (const l of [eur, thb, page.getByRole('button', { name: 'เดือนก่อนหน้า' }), page.getByRole('button', { name: 'เดือนถัดไป' })]) {
    const b = (await l.boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(44)
    expect(b.height).toBeGreaterThanOrEqual(44)
  }
  // no horizontal page scroll
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  const screenOverflow = await page.evaluate(() => {
    const s = document.querySelector('.screen')!
    return s.scrollWidth - s.clientWidth
  })
  expect(screenOverflow).toBeLessThanOrEqual(0)

  // legend rows are tap-height
  for (const row of await page.getByRole('list', { name: 'รายจ่ายตามหมวดหมู่' }).getByRole('listitem').all()) {
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }

  // screenshot of the top of the Summary (both charts need a scroll: capture the full scroll content)
  await page.addStyleTag({ content: '.app{height:auto!important}.screen{overflow:visible!important}' })
  await page.screenshot({ path: SCREENSHOT, fullPage: true })

  // THB: no euro anywhere on the screen
  await thb.click()
  await expect(thb).toHaveAttribute('aria-pressed', 'true')
  await expect(figures).toContainText('฿52,000.00')
  const text = await page.locator('.summary-screen').innerText()
  expect(text).not.toContain('€')
  const html = await page.locator('.summary-screen').innerHTML()
  expect(html).not.toContain('€')

  // back to EUR: no baht
  await eur.click()
  await expect(figures).toContainText('€2,750.00')
  expect(await page.locator('.summary-screen').innerHTML()).not.toContain('฿')
})
