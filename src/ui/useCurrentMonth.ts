import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { currentMonth, type MonthKey } from '../domain/dates'

/**
 * The Month a tab is showing, starting at the current local Month.
 *
 * An installed PWA can sit in the background across midnight. When the app
 * becomes visible again (or the window gets focus) and the current Month has
 * changed since the last check, a tab that was showing what was then the
 * current Month moves to the new one; a tab the owner had navigated elsewhere
 * is left alone. Local date parts only (`currentMonth`), never UTC.
 */
export function useCurrentMonth(): [MonthKey, Dispatch<SetStateAction<MonthKey>>] {
  const [month, setMonth] = useState<MonthKey>(() => currentMonth())
  const lastCurrent = useRef<MonthKey | null>(null)
  if (lastCurrent.current === null) lastCurrent.current = month

  useEffect(() => {
    const check = () => {
      const now = currentMonth()
      const previous = lastCurrent.current
      if (now === previous) return
      lastCurrent.current = now
      setMonth((shown) => (shown === previous ? now : shown))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', check)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', check)
    }
  }, [])

  return [month, setMonth]
}
