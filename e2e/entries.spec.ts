import { expect, test, type Locator, type Page } from '@playwright/test'

const URL_PATH = '/monthly-ledger/'
// 390x844 with a decimal keypad open: ~336px of keyboard conservatively.
const KEYPAD_OPEN_HEIGHT = 844 - 336

async function box(l: Locator) {
  const b = await l.boundingBox()
  expect(b, 'element has a layout box').not.toBeNull()
  return b!
}

async function expectInViewport(page: Page, l: Locator) {
  const b = await box(l)
  const vp = page.viewportSize()!
  expect(b.y).toBeGreaterThanOrEqual(0)
  expect(b.y + b.height).toBeLessThanOrEqual(vp.height)
  expect(b.x).toBeGreaterThanOrEqual(0)
  expect(b.x + b.width).toBeLessThanOrEqual(vp.width)
}

test('tap targets on the Entries tab are at least 44px', async ({ page }) => {
  await page.goto(URL_PATH)
  for (const name of ['เพิ่มรายการ', 'เดือนก่อนหน้า', 'เดือนถัดไป']) {
    const b = await box(page.getByRole('button', { name }))
    expect(b.width, name).toBeGreaterThanOrEqual(44)
    expect(b.height, name).toBeGreaterThanOrEqual(44)
  }
  await expect(page.getByText('ยังไม่มีรายการในเดือนนี้')).toBeVisible()
  await expect(page.getByText('แตะ ＋ เพื่อเพิ่มรายการ')).toBeVisible()

  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  const sheet = page.getByRole('dialog')
  const controls = [
    sheet.getByRole('button', { name: 'บันทึก' }),
    sheet.getByRole('button', { name: 'ปิด' }),
    sheet.getByRole('button', { name: 'รายจ่าย' }),
    sheet.getByRole('button', { name: 'รายรับ' }),
    sheet.getByRole('button', { name: 'EUR' }),
    sheet.getByRole('button', { name: 'THB' }),
    sheet.getByRole('button', { name: 'อาหาร' }),
    sheet.getByLabel('จำนวนเงิน'),
    sheet.getByLabel('วันที่'),
  ]
  for (const c of controls) {
    const b = await box(c)
    expect(b.height).toBeGreaterThanOrEqual(44)
    expect(b.width).toBeGreaterThanOrEqual(44)
  }
})

test('＋ focuses the amount input; Category grid, amount and Save stay visible with the keypad open; 3 actions record an Expense', async ({
  page,
}) => {
  await page.goto(URL_PATH)
  const sheet = page.getByRole('dialog', { includeHidden: true })
  const amount = sheet.getByLabel('จำนวนเงิน', { exact: true })

  // closed: off-screen and inert, but still mounted
  await expect(sheet).toHaveAttribute('inert', '')
  await expect(amount).toHaveAttribute('inputmode', 'decimal')

  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await expect(sheet).not.toHaveAttribute('inert', '')
  await expect(amount).toBeFocused()

  // emulate the iOS keypad by shrinking the visible height
  await page.setViewportSize({ width: 390, height: KEYPAD_OPEN_HEIGHT })
  await expect(amount).toBeFocused()
  await expectInViewport(page, sheet.getByRole('button', { name: 'บันทึก' }))
  await expectInViewport(page, amount)
  const categories = sheet.getByRole('group', { name: 'หมวดหมู่' }).getByRole('button')
  await expect(categories).toHaveCount(11)
  await expectInViewport(page, categories.first())
  await expectInViewport(page, categories.last())
  // Category grid sits above the amount field
  expect((await box(categories.last())).y).toBeLessThan((await box(amount)).y)

  // action 1: amount, action 2: Category, action 3: Save
  await page.keyboard.type('12,5')
  await sheet.getByRole('button', { name: 'อาหาร' }).click()
  await sheet.getByRole('button', { name: 'บันทึก' }).click()

  await expect(sheet).toHaveAttribute('inert', '')
  const list = page.getByRole('region', { name: 'รายการของเดือน' })
  const row = list.getByRole('button', { name: /อาหาร/ })
  await expect(row).toContainText('-€12.50')

  // survives a reload (IndexedDB)
  await page.reload()
  await expect(page.getByRole('region', { name: 'รายการของเดือน' }).getByRole('button', { name: /อาหาร/ })).toContainText('-€12.50')
})

test('edit and delete in the real browser', async ({ page }) => {
  await page.goto(URL_PATH)
  const sheet = page.getByRole('dialog', { includeHidden: true })
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await page.keyboard.type('5')
  await sheet.getByRole('button', { name: 'THB' }).click()
  await sheet.getByRole('button', { name: 'เดินทาง' }).click()
  await sheet.getByRole('button', { name: 'บันทึก' }).click()

  const list = page.getByRole('region', { name: 'รายการของเดือน' })
  await list.getByRole('button', { name: /เดินทาง/ }).click()
  await expect(sheet.getByLabel('จำนวนเงิน', { exact: true })).toHaveValue('5.00')
  await sheet.getByLabel('จำนวนเงิน', { exact: true }).fill('7')
  await sheet.getByRole('button', { name: 'บันทึก' }).click()
  await expect(page.getByRole('region', { name: 'สรุปเดือน' })).toContainText('฿7.00')

  // new Entry now defaults to THB (last saved Currency)
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await expect(sheet.getByRole('button', { name: 'THB' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'ปิด' }).click()

  await list.getByRole('button', { name: /เดินทาง/ }).click()
  await sheet.getByRole('button', { name: 'ลบรายการ' }).click()
  await sheet.getByRole('button', { name: 'ลบ', exact: true }).click()
  await expect(page.getByText('ยังไม่มีรายการในเดือนนี้')).toBeVisible()
})

test('month arrows navigate; Thai Gregorian label', async ({ page }) => {
  await page.goto(URL_PATH)
  const heading = page.getByRole('heading', { level: 1 })
  const before = await heading.textContent()
  expect(before).toMatch(/^[฀-๿]+ \d{4}$/)
  await page.getByRole('button', { name: 'เดือนถัดไป' }).click()
  await expect(heading).not.toHaveText(before!)
  await page.getByRole('button', { name: 'เดือนก่อนหน้า' }).click()
  await expect(heading).toHaveText(before!)
})
