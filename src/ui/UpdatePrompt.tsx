import { useServiceWorker } from '../pwa/useServiceWorker'

/** Shown when a new version is waiting. Reloads only when the owner taps it. */
export function UpdatePrompt() {
  const { needRefresh, update } = useServiceWorker()
  if (!needRefresh) return null
  return (
    <button type="button" className="update-prompt" onClick={update}>
      มีเวอร์ชันใหม่ — แตะเพื่อโหลดใหม่
    </button>
  )
}
