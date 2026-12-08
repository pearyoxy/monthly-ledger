import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db, seedIfFirstLaunch } from '../../db/schema'
import { SettingsScreen } from './SettingsScreen'

describe('SettingsScreen', () => {
  it('composes the storage status and data sections (no file probe), and shows persistence from meta', async () => {
    await seedIfFirstLaunch(db)
    await db.meta.toCollection().modify({ persisted: true })
    render(<SettingsScreen />)
    expect(screen.getByRole('heading', { name: 'ข้อมูล' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'ทดสอบไฟล์' })).toBeNull()
    await waitFor(() => expect(screen.getByTestId('storage-status').textContent).toContain('ถาวร'))
    expect(screen.getByTestId('storage-status').textContent).not.toContain('ไม่ถาวร')
  })

  it('says storage is not persistent when persisted is false', async () => {
    await seedIfFirstLaunch(db)
    await db.meta.toCollection().modify({ persisted: false })
    render(<SettingsScreen />)
    await waitFor(() => expect(screen.getByTestId('storage-status').textContent).toContain('ไม่ถาวร'))
  })
})
