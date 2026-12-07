import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StandaloneBanner } from './StandaloneBanner'

function mockMatchMedia(standalone: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)' ? standalone : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('StandaloneBanner', () => {
  it('shows the Thai add-to-Home-Screen notice when not standalone', () => {
    mockMatchMedia(false)
    render(<StandaloneBanner />)
    const banner = screen.getByRole('note')
    expect(banner.textContent).toContain('หน้าจอโฮม')
    expect(banner.textContent).toContain('Safari')
  })

  it('hides when display-mode: standalone matches', () => {
    mockMatchMedia(true)
    render(<StandaloneBanner />)
    expect(screen.queryByRole('note')).toBeNull()
  })
})
