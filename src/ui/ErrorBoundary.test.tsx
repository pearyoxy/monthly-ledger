import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Boom(): never {
  throw new RangeError('Invalid time value')
}

beforeEach(() => {
  // React logs the caught render error; keep the test output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>ปกติ</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('ปกติ')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a short Thai message and a reload button instead of a blank screen when a child throws', () => {
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert').textContent).toContain('เกิดข้อผิดพลาด — ลองปิดแล้วเปิดแอปใหม่')
    expect(screen.getByRole('button', { name: 'โหลดใหม่' })).toBeTruthy()
  })

  it('the reload button reloads the page', () => {
    const onReload = vi.fn()
    render(
      <ErrorBoundary onReload={onReload}>
        <Boom />
      </ErrorBoundary>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'โหลดใหม่' }))
    expect(onReload).toHaveBeenCalledTimes(1)
  })
})
