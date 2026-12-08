import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCurrentMonth } from './useCurrentMonth'

const DEC_31 = new Date(2026, 11, 31, 23, 50)
const JAN_1 = new Date(2027, 0, 1, 0, 10)

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

function resume() {
  setVisibility('visible')
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: DEC_31 })
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('useCurrentMonth', () => {
  it('starts on the current local Month', () => {
    const { result } = renderHook(() => useCurrentMonth())
    expect(result.current[0]).toBe('2026-12')
  })

  it('moves to the new current Month when resumed after midnight into a new Month', () => {
    const { result } = renderHook(() => useCurrentMonth())
    vi.setSystemTime(JAN_1)
    resume()
    expect(result.current[0]).toBe('2027-01')
  })

  it('also moves on window focus', () => {
    const { result } = renderHook(() => useCurrentMonth())
    vi.setSystemTime(JAN_1)
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(result.current[0]).toBe('2027-01')
  })

  it('does nothing while the page is hidden, and catches up when it becomes visible', () => {
    const { result } = renderHook(() => useCurrentMonth())
    vi.setSystemTime(JAN_1)
    setVisibility('hidden')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current[0]).toBe('2026-12')
    resume()
    expect(result.current[0]).toBe('2027-01')
  })

  it('leaves the Month alone if the owner had navigated to another Month', () => {
    const { result } = renderHook(() => useCurrentMonth())
    act(() => result.current[1]('2026-09'))
    vi.setSystemTime(JAN_1)
    resume()
    expect(result.current[0]).toBe('2026-09')
  })

  it('after leaving a navigated Month alone, the new current Month is the reference for the next check', () => {
    const { result } = renderHook(() => useCurrentMonth())
    vi.setSystemTime(JAN_1)
    act(() => result.current[1]('2026-11'))
    resume()
    expect(result.current[0]).toBe('2026-11')
    resume()
    expect(result.current[0]).toBe('2026-11')
    // showing the (new) current Month when the next change happens: moves along
    act(() => result.current[1]('2027-01'))
    vi.setSystemTime(new Date(2027, 1, 1, 0, 5))
    resume()
    expect(result.current[0]).toBe('2027-02')
  })

  it('a resume within the same Month changes nothing', () => {
    const { result } = renderHook(() => useCurrentMonth())
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59))
    resume()
    expect(result.current[0]).toBe('2026-12')
  })

  it('removes its listeners on unmount', () => {
    const { result, unmount } = renderHook(() => useCurrentMonth())
    unmount()
    vi.setSystemTime(JAN_1)
    resume()
    expect(result.current[0]).toBe('2026-12')
  })
})
