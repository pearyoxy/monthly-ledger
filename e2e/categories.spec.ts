import { expect, test, type Locator } from '@playwright/test'

const URL_PATH = '/monthly-ledger/'

async function expectTapTarget(l: Locator, label: string) {
  const b = await l.boundingBox()
  expect(b, `${label} has a layout box`).not.toBeNull()
  expect(b!.height, label).toBeGreaterThanOrEqual(44)
  expect(b!.width, label).toBeGreaterThanOrEqual(44)
}

test('Category controls are at least 44px and the 30 icons fit the screen width', async ({ page }) => {
  await page.goto(URL_PATH + '#/settings')
  const expense = page.getByRole('region', { name: 'รายจ่าย' })
  await expectTapTarget(expense.getByRole('button', { name: 'เลื่อนลง อาหาร' }), 'move down')
  await expectTapTarget(expense.getByRole('button', { name: 'เลื่อนขึ้น เดินทาง' }), 'move up')
  await expectTapTarget(expense.getByRole('button', { name: /อาหาร แก้ไข$/ }), 'row')
  await expectTapTarget(expense.getByRole('button', { name: 'เพิ่มหมวดหมู่' }), 'add')

  await expense.getByRole('button', { name: /อาหาร แก้ไข$/ }).click()
  const editor = page.getByRole('group', { name: 'ตัวแก้ไขหมวดหมู่' })
  const icons = editor.getByRole('group', { name: 'ไอคอน' }).getByRole('button')
  await expect(icons).toHaveCount(30)
  for (const i of [0, 5, 29]) await expectTapTarget(icons.nth(i), `icon ${i}`)
  const vp = page.viewportSize()!
  const last = (await icons.last().boundingBox())!
  expect(last.x + last.width).toBeLessThanOrEqual(vp.width)
  for (const name of ['บันทึก', 'ยกเลิก', 'ลบหมวดหมู่']) {
    await expectTapTarget(editor.getByRole('button', { name }), name)
  }
  await expectTapTarget(editor.getByLabel('ชื่อ'), 'name input')
})

test('add, rename and reorder persist across a reload', async ({ page }) => {
  await page.goto(URL_PATH + '#/settings')
  const income = page.getByRole('region', { name: 'รายรับ' })
  await income.getByRole('button', { name: 'เพิ่มหมวดหมู่' }).click()
  const editor = page.getByRole('group', { name: 'ตัวแก้ไขหมวดหมู่' })
  await editor.getByLabel('ชื่อ').fill('ขายของ')
  await editor.getByRole('group', { name: 'ไอคอน' }).getByRole('button', { name: '🎁' }).click()
  await editor.getByRole('button', { name: 'บันทึก' }).click()
  await expect(income.getByRole('button', { name: /ขายของ แก้ไข$/ })).toBeVisible()

  await income.getByRole('button', { name: 'เลื่อนขึ้น ขายของ' }).click()
  await income.getByRole('button', { name: /ขายของ แก้ไข$/ }).click()
  await editor.getByLabel('ชื่อ').fill('ขายของออนไลน์')
  await editor.getByRole('button', { name: 'บันทึก' }).click()
  // Wait for the persisted state before reloading, or the reload can beat the commit.
  await expect(income.getByRole('button', { name: /ขายของออนไลน์ แก้ไข$/ })).toBeVisible()

  await page.reload()
  const rows = page.getByRole('region', { name: 'รายรับ' }).getByRole('button', { name: /แก้ไข$/ })
  await expect(rows).toHaveText([/เงินเดือน/, /ฟรีแลนซ์\/งานเสริม/, /ขายของออนไลน์/, /รายได้อื่น/])
})

test('deleting a used Category hides it from the Entry form but keeps its Entry and totals', async ({ page }) => {
  await page.goto(URL_PATH)
  const sheet = page.getByRole('dialog', { includeHidden: true })
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await page.keyboard.type('12.5')
  await sheet.getByRole('button', { name: 'บันเทิง' }).click()
  await sheet.getByRole('button', { name: 'บันทึก' }).click()
  const totals = page.getByRole('region', { name: 'สรุปเดือน' })
  await expect(totals).toContainText('€12.50')

  await page.getByRole('tab', { name: 'ตั้งค่า' }).click()
  const expense = page.getByRole('region', { name: 'รายจ่าย' })
  await expense.getByRole('button', { name: /บันเทิง แก้ไข$/ }).click()
  await page.getByRole('button', { name: 'ลบหมวดหมู่' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'ซ่อน' }).click()
  await expect(expense.getByRole('button', { name: /บันเทิง แก้ไข$/ })).toHaveCount(0)

  const hidden = page.locator('details.cm-hidden')
  await expect(hidden).not.toHaveAttribute('open', '')
  await hidden.locator('summary').click()
  await expect(hidden.getByRole('button', { name: 'แสดงอีกครั้ง บันเทิง' })).toBeVisible()

  await page.getByRole('tab', { name: 'รายการ', exact: true }).click()
  await expect(page.getByRole('region', { name: 'รายการของเดือน' }).getByRole('button', { name: /บันเทิง/ })).toContainText('-€12.50')
  await expect(totals).toContainText('€12.50')
  await page.getByRole('button', { name: 'เพิ่มรายการ' }).click()
  await expect(sheet.getByRole('button', { name: 'บันเทิง' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'อาหาร' })).toBeVisible()
})
