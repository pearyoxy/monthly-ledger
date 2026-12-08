import { expect, test } from '@playwright/test'

const URL_PATH = '/monthly-ledger/'

test('loads, installs the service worker, and still renders offline', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== origin) foreign.push(r.url())
  })

  await page.goto(URL_PATH)
  const tabs = page.getByRole('tablist', { name: 'เมนูหลัก' })
  await expect(tabs).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(3)
  await expect(page.getByRole('tab', { name: 'รายการ' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'สรุป' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'ตั้งค่า' })).toBeVisible()

  // Wait until the service worker is active, has the right scope, and controls the page.
  const scope = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    return reg.scope
  })
  expect(scope).toBe(new URL(URL_PATH, origin).href)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)

  // Manifest sanity (scope / start_url / Thai name).
  const manifest = await page.evaluate(async () => (await (await fetch('/monthly-ledger/manifest.webmanifest')).json()) as Record<string, string>)
  expect(manifest.name).toBe('รายรับรายจ่าย')
  expect(manifest.short_name).toBe('รายรับจ่าย')
  expect(manifest.start_url).toBe('/monthly-ledger/')
  expect(manifest.scope).toBe('/monthly-ledger/')
  expect(manifest.display).toBe('standalone')

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('tablist', { name: 'เมนูหลัก' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'ตั้งค่า' })).toBeVisible()

  // Offline, the Settings screen (storage-backed) still works and DB is seeded.
  await page.getByRole('tab', { name: 'ตั้งค่า' }).click()
  await expect(page.getByRole('heading', { name: 'ข้อมูล', exact: true })).toBeVisible()
  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))
  expect(dbs).toContain('monthly-ledger')

  expect(foreign, 'no request leaves the app origin').toEqual([])
})
