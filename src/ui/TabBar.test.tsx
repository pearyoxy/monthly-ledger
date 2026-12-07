import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../pwa/useServiceWorker', () => ({
  useServiceWorker: () => ({ needRefresh: false, update: vi.fn() }),
}))

import { App } from '../App'
import { TabBar } from './TabBar'

beforeEach(() => {
  window.location.hash = ''
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
})

describe('TabBar', () => {
  it('shows the three Thai tabs in order', () => {
    render(<TabBar active="entries" onSelect={() => {}} />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.getAttribute('aria-label'))).toEqual(['รายการ', 'สรุป', 'ตั้งค่า'])
    expect(tabs.map((t) => t.querySelector('.tab-label')?.textContent)).toEqual(['รายการ', 'สรุป', 'ตั้งค่า'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  })
})

describe('App navigation', () => {
  it('opens on Entries and switches screens with the tab bar (hash route)', () => {
    render(<App />)
    expect(screen.getByRole('tab', { name: 'รายการ' }).getAttribute('aria-selected')).toBe('true')
    // Entries screen (Task 3): Month header + floating ＋ button
    expect(screen.getByRole('button', { name: 'เพิ่มรายการ' })).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'สรุป' }))
    expect(window.location.hash).toBe('#/summary')
    // Summary screen (Task 4): the placeholder heading is gone; assert its Currency toggle
    expect(screen.getByRole('group', { name: 'สกุลเงิน' })).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'ตั้งค่า' }))
    expect(window.location.hash).toBe('#/settings')
    expect(screen.getByRole('heading', { name: 'ตั้งค่า' })).toBeTruthy()
  })

  it('starts on the tab named by the hash', () => {
    window.location.hash = '#/settings'
    render(<App />)
    expect(screen.getByRole('heading', { name: 'ตั้งค่า' })).toBeTruthy()
  })
})
