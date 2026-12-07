import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = { needRefresh: false, update: vi.fn() }
vi.mock('../pwa/useServiceWorker', () => ({
  useServiceWorker: () => state,
}))

import { UpdatePrompt } from './UpdatePrompt'

beforeEach(() => {
  state.needRefresh = false
  state.update = vi.fn()
})

describe('UpdatePrompt', () => {
  it('renders nothing when no new version is waiting', () => {
    render(<UpdatePrompt />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the exact Thai prompt when a new version is waiting, and never reloads on its own', () => {
    state.needRefresh = true
    render(<UpdatePrompt />)
    const btn = screen.getByRole('button', { name: 'มีเวอร์ชันใหม่ — แตะเพื่อโหลดใหม่' })
    expect(state.update).not.toHaveBeenCalled()
    fireEvent.click(btn)
    expect(state.update).toHaveBeenCalledTimes(1)
  })
})
