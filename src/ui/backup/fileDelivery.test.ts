import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deliverFile, downloadFile, readFileText, type ShareEnv, type ShareOutcome } from './fileDelivery'

function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer))
    r.onerror = () => reject(r.error)
    r.readAsArrayBuffer(blob)
  })
}

const domError = (name: string) => Object.assign(new Error(name), { name })

function env(over: Partial<ShareEnv> = {}): ShareEnv & { download: ReturnType<typeof vi.fn> } {
  return { download: vi.fn(), ...over } as ShareEnv & { download: ReturnType<typeof vi.fn> }
}

async function outcome(d: ReturnType<typeof deliverFile>): Promise<ShareOutcome> {
  if (d.via !== 'share') throw new Error(`expected share, got ${d.via}`)
  return d.done
}

describe('deliverFile: share path', () => {
  it('shares the file as its own type when canShare accepts it, called synchronously, with no title or text', async () => {
    const share = vi.fn(() => Promise.resolve())
    const canShare = vi.fn(() => true)
    const e = env({ share, canShare })
    const d = deliverFile('monthly-ledger-backup-2027-01-15.json', '{"a":1}', 'application/json', e)
    // synchronous: share() has already been called when deliverFile returns
    expect(share).toHaveBeenCalledTimes(1)
    const data = (share.mock.calls[0] as unknown as [ShareData])[0]
    expect(Object.keys(data)).toEqual(['files'])
    const file = data.files![0]
    expect(file.name).toBe('monthly-ledger-backup-2027-01-15.json')
    expect(file.type).toBe('application/json')
    expect(new TextDecoder().decode(await readBytes(file))).toBe('{"a":1}')
    expect(await outcome(d)).toBe('shared')
    expect(e.download).not.toHaveBeenCalled()
  })

  it('AbortError (owner closed the share sheet) is "cancelled"', async () => {
    const d = deliverFile('a.json', '{}', 'application/json', env({ canShare: () => true, share: () => Promise.reject(domError('AbortError')) }))
    expect(await outcome(d)).toBe('cancelled')
  })

  it('InvalidStateError (a share is already open) is "busy"', async () => {
    const d = deliverFile('a.json', '{}', 'application/json', env({ canShare: () => true, share: () => Promise.reject(domError('InvalidStateError')) }))
    expect(await outcome(d)).toBe('busy')
  })

  it('any other rejection is "failed"', async () => {
    for (const err of [domError('NotAllowedError'), domError('DataError'), new TypeError('x'), 'weird']) {
      const d = deliverFile('a.json', '{}', 'application/json', env({ canShare: () => true, share: () => Promise.reject(err) }))
      expect(await outcome(d)).toBe('failed')
    }
  })

  it('a share() that throws synchronously is "failed", not an exception', async () => {
    const d = deliverFile('a.json', '{}', 'application/json', env({
      canShare: () => true,
      share: () => {
        throw new TypeError('boom')
      },
    }))
    expect(await outcome(d)).toBe('failed')
  })

  it('when application/json is refused, retries as text/plain keeping the .json name and identical bytes', async () => {
    const share = vi.fn(() => Promise.resolve())
    const canShare = vi.fn((d: ShareData) => d.files![0].type === 'text/plain')
    const d = deliverFile('monthly-ledger-backup-2027-01-15.json', '{"ไทย":"ข้อมูล"}', 'application/json', env({ share, canShare }))
    expect(canShare).toHaveBeenCalledTimes(2)
    expect(share).toHaveBeenCalledTimes(1)
    const file = (share.mock.calls[0] as unknown as [ShareData])[0].files![0]
    expect(file.type).toBe('text/plain')
    expect(file.name).toBe('monthly-ledger-backup-2027-01-15.json')
    expect(new TextDecoder().decode(await readBytes(file))).toBe('{"ไทย":"ข้อมูล"}')
    expect(await outcome(d)).toBe('shared')
  })

  it('CSV: shares as text/csv, falls back to text/plain named .csv; the BOM bytes survive', async () => {
    const share = vi.fn(() => Promise.resolve())
    deliverFile('monthly-ledger-2027-01-15.csv', '﻿date\r\n', 'text/csv', env({ share, canShare: () => true }))
    let file = (share.mock.calls[0] as unknown as [ShareData])[0].files![0]
    expect(file.type).toBe('text/csv')
    expect([...(await readBytes(file)).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])

    deliverFile('monthly-ledger-2027-01-15.csv', '﻿date\r\n', 'text/csv', env({ share, canShare: (d) => d.files![0].type === 'text/plain' }))
    file = (share.mock.calls[1] as unknown as [ShareData])[0].files![0]
    expect(file.type).toBe('text/plain')
    expect(file.name).toBe('monthly-ledger-2027-01-15.csv')
  })
})

describe('deliverFile: download fallback', () => {
  it('downloads when canShare refuses both types', () => {
    const share = vi.fn(() => Promise.resolve())
    const e = env({ share, canShare: () => false })
    const d = deliverFile('a.json', '{}', 'application/json', e)
    expect(d.via).toBe('download')
    expect(share).not.toHaveBeenCalled()
    expect(e.download).toHaveBeenCalledTimes(1)
    const file = e.download.mock.calls[0][0] as File
    expect(file.name).toBe('a.json')
    expect(file.type).toBe('application/json')
  })

  it('downloads when there is no navigator.share', () => {
    const e = env({ canShare: () => true })
    expect(deliverFile('a.json', '{}', 'application/json', e).via).toBe('download')
    expect(e.download).toHaveBeenCalledTimes(1)
  })

  it('downloads when share exists but canShare does not (file sharing support unknown)', () => {
    const share = vi.fn(() => Promise.resolve())
    const e = env({ share })
    expect(deliverFile('a.json', '{}', 'application/json', e).via).toBe('download')
    expect(share).not.toHaveBeenCalled()
  })

  it('treats a throwing canShare as "no"', () => {
    const e = env({
      share: vi.fn(() => Promise.resolve()),
      canShare: () => {
        throw new TypeError('bad')
      },
    })
    expect(deliverFile('a.json', '{}', 'application/json', e).via).toBe('download')
  })

  it('reports "unavailable" if even the download cannot start', () => {
    const e = env()
    e.download.mockImplementation(() => {
      throw new Error('no blob URLs')
    })
    expect(deliverFile('a.json', '{}', 'application/json', e).via).toBe('unavailable')
  })
})

describe('downloadFile', () => {
  const created: string[] = []
  const revoked: string[] = []
  let clicks: { download: string; href: string; inDom: boolean }[] = []

  beforeEach(() => {
    vi.useFakeTimers()
    created.length = 0
    revoked.length = 0
    clicks = []
    URL.createObjectURL = vi.fn(() => {
      created.push('blob:test/1')
      return 'blob:test/1'
    })
    URL.revokeObjectURL = vi.fn((u: string) => void revoked.push(u))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({ download: this.download, href: this.getAttribute('href') ?? '', inDom: document.body.contains(this) })
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('clicks a temporary <a download> with a blob URL, removes it, and revokes the URL later', () => {
    downloadFile(new File(['x'], 'monthly-ledger-2027-01-15.csv', { type: 'text/csv' }))
    expect(clicks).toEqual([{ download: 'monthly-ledger-2027-01-15.csv', href: 'blob:test/1', inDom: true }])
    expect(document.querySelectorAll('a').length).toBe(0)
    expect(revoked).toEqual([])
    vi.advanceTimersByTime(60_000)
    expect(revoked).toEqual(['blob:test/1'])
  })
})

describe('readFileText', () => {
  it('reads UTF-8 text including Thai', async () => {
    expect(await readFileText(new File(['{"name":"อาหาร"}'], 'b.json'))).toBe('{"name":"อาหาร"}')
  })
})
