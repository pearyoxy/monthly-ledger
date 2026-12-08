import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const URL_PATH = '/monthly-ledger/'
const NOTE = 'กาแฟ, "ร้าน" ใหม่'

/** Removes Web Share so the app must use the <a download> fallback. */
async function withoutWebShare(page: Page) {
  await page.addInitScript(() => {
    delete (Navigator.prototype as unknown as Record<string, unknown>).share
    delete (Navigator.prototype as unknown as Record<string, unknown>).canShare
  })
}

/** Replaces Web Share with a recorder that notes whether the tap's user activation was still active. */
async function withRecordingWebShare(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __shares: unknown[] }
    w.__shares = []
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: (data: ShareData) => {
        const f = data.files![0]
        w.__shares.push({ active: navigator.userActivation.isActive, name: f.name, type: f.type, keys: Object.keys(data) })
        return Promise.resolve()
      },
    })
  })
}

async function addExpense(page: Page, amount: string, note?: string) {
  const sheet = page.getByRole('dialog', { includeHidden: true })
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await page.keyboard.type(amount)
  await sheet.getByRole('button', { name: 'อาหาร' }).click()
  if (note) await sheet.getByLabel('หมายเหตุ (ไม่บังคับ)').fill(note)
  await sheet.getByRole('button', { name: 'บันทึก' }).click()
  await expect(sheet).toHaveAttribute('inert', '')
}

const localToday = (page: Page) =>
  page.evaluate(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

test('Backup -> change data -> Restore reproduces the data; CSV Export; invalid file rejected (download fallback)', async ({ page }, testInfo) => {
  await withoutWebShare(page)
  await page.goto(URL_PATH)
  await addExpense(page, '12,5', NOTE)
  const today = await localToday(page)

  await page.getByRole('tab', { name: 'ตั้งค่า' }).click()
  const data = page.getByRole('region', { name: 'ข้อมูล', exact: true })
  await expect(data.getByText('ยังไม่เคยสำรอง')).toBeVisible()

  // Backup via <a download>, then answer the question
  const backupDownload = page.waitForEvent('download')
  await data.getByRole('button', { name: 'สำรองข้อมูล' }).click()
  const dl = await backupDownload
  expect(dl.suggestedFilename()).toBe(`monthly-ledger-backup-${today}.json`)
  const backupPath = testInfo.outputPath('backup.json')
  await dl.saveAs(backupPath)
  const ask = data.getByRole('alertdialog')
  await expect(ask).toContainText('บันทึกไฟล์สำเร็จหรือไม่?')
  await ask.getByRole('button', { name: 'ใช่' }).click()
  await expect(data.getByText(/^สำรองล่าสุด: \d{1,2} \S+ 20\d\d$/)).toBeVisible()

  const file = JSON.parse(readFileSync(backupPath, 'utf8'))
  expect(file.app).toBe('monthly-ledger')
  expect(file.schemaVersion).toBe(1)
  expect(file.entries).toHaveLength(1)
  expect(file.entries[0]).toMatchObject({ amountMinor: 1250, currency: 'EUR', kind: 'expense', note: NOTE, date: today })
  expect(file.categories).toHaveLength(14)
  expect(Object.keys(file.meta).sort()).toEqual(['firstUseAt', 'lastCurrency'])

  // CSV Export via <a download>: BOM, header, escaped note; no question asked
  const csvDownload = page.waitForEvent('download')
  await data.getByRole('button', { name: 'ส่งออก CSV' }).click()
  const csv = await csvDownload
  expect(csv.suggestedFilename()).toBe(`monthly-ledger-${today}.csv`)
  const csvPath = testInfo.outputPath('export.csv')
  await csv.saveAs(csvPath)
  const bytes = readFileSync(csvPath)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  expect(bytes.subarray(3).toString('utf8')).toBe(
    `date,kind,amount,currency,category,note\r\n${today},expense,12.50,EUR,อาหาร,"กาแฟ, ""ร้าน"" ใหม่"\r\n`,
  )
  await expect(data.getByRole('alertdialog')).toHaveCount(0)

  // change the data: delete the Entry, add a different one
  await page.getByRole('tab', { name: 'รายการ' }).click()
  const list = page.getByRole('region', { name: 'รายการของเดือน' })
  const sheet = page.getByRole('dialog', { includeHidden: true })
  await list.getByRole('button', { name: /อาหาร/ }).click()
  await sheet.getByRole('button', { name: 'ลบรายการ' }).click()
  await sheet.getByRole('button', { name: 'ลบ', exact: true }).click()
  await addExpense(page, '99')
  await addExpense(page, '1')
  await expect(list.getByRole('button')).toHaveCount(2)

  // an invalid file is rejected and changes nothing
  await page.getByRole('tab', { name: 'ตั้งค่า' }).click()
  await data.getByLabel('กู้คืนข้อมูล').setInputFiles({
    name: 'monthly-ledger-probe.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"monthly-ledger-probe","note":"ทดสอบไฟล์"}'),
  })
  await expect(data.getByRole('alert')).toHaveText('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง')
  await expect(data.getByRole('alertdialog')).toHaveCount(0)

  // Restore the real Backup
  await data.getByLabel('กู้คืนข้อมูล').setInputFiles(backupPath)
  const confirm = data.getByRole('alertdialog')
  await expect(confirm).toContainText('ไฟล์นี้มี 1 รายการ')
  await expect(confirm).toContainText('(2 รายการ)')
  await confirm.getByRole('button', { name: 'กู้คืน' }).click()
  await expect(data.getByRole('status')).toHaveText('กู้คืนข้อมูลแล้ว (1 รายการ)')

  await page.getByRole('tab', { name: 'รายการ' }).click()
  await expect(list.getByRole('button')).toHaveCount(1)
  await expect(list.getByRole('button', { name: /อาหาร/ })).toContainText('-€12.50')
  await expect(list).toContainText(NOTE)

  // and it survives a reload
  await page.reload()
  await expect(page.getByRole('region', { name: 'รายการของเดือน' }).getByRole('button')).toHaveCount(1)
})

test('share path: share() is called while the tap is still a user activation; lastBackupAt set on resolve', async ({ page }) => {
  await withRecordingWebShare(page)
  await page.goto(URL_PATH)
  await addExpense(page, '5')
  const today = await localToday(page)
  await page.getByRole('tab', { name: 'ตั้งค่า' }).click()
  const data = page.getByRole('region', { name: 'ข้อมูล', exact: true })

  await data.getByRole('button', { name: 'สำรองข้อมูล' }).click()
  await expect(data.getByText(/^สำรองล่าสุด: /)).toBeVisible()
  await data.getByRole('button', { name: 'ส่งออก CSV' }).click()

  const shares = await page.evaluate(() => (window as unknown as { __shares: unknown[] }).__shares)
  expect(shares).toEqual([
    { active: true, name: `monthly-ledger-backup-${today}.json`, type: 'application/json', keys: ['files'] },
    { active: true, name: `monthly-ledger-${today}.csv`, type: 'text/csv', keys: ['files'] },
  ])
  await expect(data.getByRole('alertdialog')).toHaveCount(0)
})

test('reminder banner appears on the Entries tab after 30 days and disappears after a Backup', async ({ page }) => {
  await withoutWebShare(page)
  await page.clock.setFixedTime(new Date(2027, 0, 1, 10, 0))
  await page.goto(URL_PATH)
  await addExpense(page, '3')
  const banner = page.getByRole('region', { name: 'เตือนสำรองข้อมูล' })
  await expect(banner).toHaveCount(0)

  await page.clock.setFixedTime(new Date(2027, 0, 31, 23, 0)) // 30 days: not yet
  await page.reload()
  await expect(page.getByRole('region', { name: 'รายการของเดือน' })).toBeVisible()
  await expect(banner).toHaveCount(0)

  await page.clock.setFixedTime(new Date(2027, 1, 1, 8, 0)) // 31 days
  await page.reload()
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('ยังไม่เคยสำรองข้อมูล')
  const box = await banner.getByRole('button', { name: 'สำรองข้อมูล' }).boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)

  const download = page.waitForEvent('download')
  await banner.getByRole('button', { name: 'สำรองข้อมูล' }).click()
  expect((await download).suggestedFilename()).toBe('monthly-ledger-backup-2027-02-01.json')
  await banner.getByRole('alertdialog').getByRole('button', { name: 'ใช่' }).click()
  await expect(banner).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('region', { name: 'รายการของเดือน' })).toBeVisible()
  await expect(banner).toHaveCount(0)
})
