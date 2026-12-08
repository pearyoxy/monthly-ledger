/**
 * Hands a generated file (Backup JSON or CSV Export) to the owner.
 *
 * Mechanism, from the iPhone 13 device probe (plan, "Device probe results"):
 * 1. navigator.share({ files }) with the file's real type when
 *    navigator.canShare accepts it (Save to Files works, and the promise
 *    resolves after saving);
 * 2. if that type is refused, the same bytes and name as `text/plain`;
 * 3. otherwise an `<a download>` Blob link (iOS opens a preview with a share
 *    button — a workable fallback only).
 *
 * iOS only allows share() during the tap's user activation, so deliverFile is
 * deliberately NOT async: everything up to the share() call runs
 * synchronously in the caller's tap handler. Callers must not await anything
 * before calling it. No `title`/`text` is passed (LINE posts them as an extra
 * message).
 */

export interface ShareEnv {
  share?: (data: ShareData) => Promise<void>
  canShare?: (data: ShareData) => boolean
  download: (file: File) => void
}

/**
 * shared: the share promise resolved; cancelled: AbortError (sheet closed);
 * busy: InvalidStateError (another share is still open — ignore the tap);
 * failed: anything else.
 */
export type ShareOutcome = 'shared' | 'cancelled' | 'busy' | 'failed'

export type Delivery =
  | { via: 'share'; done: Promise<ShareOutcome> }
  | { via: 'download' }
  | { via: 'unavailable' }

const DOWNLOAD_URL_LIFETIME_MS = 60_000

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS)
}

export function browserShareEnv(): ShareEnv {
  const nav = navigator as Navigator & Partial<Pick<Navigator, 'share' | 'canShare'>>
  return {
    share: typeof nav.share === 'function' ? (data) => nav.share!(data) : undefined,
    canShare: typeof nav.canShare === 'function' ? (data) => nav.canShare!(data) : undefined,
    download: downloadFile,
  }
}

function errorName(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && typeof (e as { name?: unknown }).name === 'string'
    ? (e as { name: string }).name
    : undefined
}

function toOutcome(e: unknown): ShareOutcome {
  const name = errorName(e)
  if (name === 'AbortError') return 'cancelled'
  if (name === 'InvalidStateError') return 'busy'
  return 'failed'
}

function accepts(canShare: NonNullable<ShareEnv['canShare']>, file: File): boolean {
  try {
    return canShare({ files: [file] }) === true
  } catch {
    return false
  }
}

export function deliverFile(name: string, content: string, mime: string, env: ShareEnv = browserShareEnv()): Delivery {
  const file = new File([content], name, { type: mime })

  if (env.share && env.canShare) {
    let shareable: File | undefined
    if (accepts(env.canShare, file)) shareable = file
    else if (mime !== 'text/plain') {
      const plain = new File([content], name, { type: 'text/plain' })
      if (accepts(env.canShare, plain)) shareable = plain
    }
    if (shareable) {
      let done: Promise<ShareOutcome>
      try {
        done = env.share({ files: [shareable] }).then(
          (): ShareOutcome => 'shared',
          (e: unknown) => toOutcome(e),
        )
      } catch (e) {
        done = Promise.resolve(toOutcome(e))
      }
      return { via: 'share', done }
    }
  }

  try {
    env.download(file)
    return { via: 'download' }
  } catch {
    return { via: 'unavailable' }
  }
}

/** Reads a picked file as UTF-8 text (FileReader works on every iOS version we target). */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsText(file, 'utf-8')
  })
}
