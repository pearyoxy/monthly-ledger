import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProbeSection } from './ProbeSection'

function setNav(props: Record<string, unknown>) {
  for (const [k, v] of Object.entries(props)) {
    Object.defineProperty(navigator, k, { value: v, configurable: true })
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  for (const k of ['share', 'canShare']) delete (navigator as unknown as Record<string, unknown>)[k]
})

describe('ProbeSection', () => {
  it('has the Thai heading ทดสอบไฟล์ and the three probe controls', () => {
    render(<ProbeSection persisted={true} />)
    expect(screen.getByRole('heading', { name: 'ทดสอบไฟล์' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'แชร์ไฟล์ตัวอย่าง' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'ดาวน์โหลดไฟล์ตัวอย่าง' })).toBeTruthy()
    expect(screen.getByLabelText('เลือกไฟล์')).toBeTruthy()
  })

  it('shows the persist() result', () => {
    const { rerender } = render(<ProbeSection persisted={true} />)
    expect(screen.getByTestId('probe-persist').textContent).toContain('true')
    rerender(<ProbeSection persisted={false} />)
    expect(screen.getByTestId('probe-persist').textContent).toContain('false')
  })

  it('shares a sample JSON file via navigator.share({files}) and shows the canShare result', async () => {
    const canShare = vi.fn().mockReturnValue(true)
    const share = vi.fn().mockResolvedValue(undefined)
    setNav({ canShare, share })
    render(<ProbeSection persisted={true} />)

    fireEvent.click(screen.getByRole('button', { name: 'แชร์ไฟล์ตัวอย่าง' }))

    expect(share).toHaveBeenCalledTimes(1)
    const arg = share.mock.calls[0][0] as { files: File[] }
    expect(arg.files).toHaveLength(1)
    expect(arg.files[0].name).toMatch(/\.json$/)
    expect(arg.files[0].type).toBe('application/json')
    expect(arg.files[0].size).toBeGreaterThan(0)
    expect(screen.getByTestId('probe-canshare').textContent).toContain('true')
    await waitFor(() => expect(screen.getByTestId('probe-share-result').textContent).toContain('สำเร็จ'))
  })

  it('reports the error name when sharing is rejected or cancelled', async () => {
    const err = Object.assign(new Error('x'), { name: 'AbortError' })
    setNav({ canShare: vi.fn().mockReturnValue(false), share: vi.fn().mockRejectedValue(err) })
    render(<ProbeSection persisted={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'แชร์ไฟล์ตัวอย่าง' }))
    expect(screen.getByTestId('probe-canshare').textContent).toContain('false')
    await waitFor(() => expect(screen.getByTestId('probe-share-result').textContent).toContain('AbortError'))
  })

  it('reports unsupported when navigator.share is missing', () => {
    render(<ProbeSection persisted={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'แชร์ไฟล์ตัวอย่าง' }))
    expect(screen.getByTestId('probe-share-result').textContent).toContain('ไม่รองรับ')
  })

  it('downloads the same sample via an <a download> Blob link', () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:probe')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.getAttribute('download')).toMatch(/\.json$/)
      expect(this.href).toBe('blob:probe')
    })
    render(<ProbeSection persisted={true} />)
    fireEvent.click(screen.getByRole('button', { name: 'ดาวน์โหลดไฟล์ตัวอย่าง' }))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob)
    expect(click).toHaveBeenCalledTimes(1)
    click.mockRestore()
  })

  it('shows name and size of a picked file', async () => {
    render(<ProbeSection persisted={true} />)
    const file = new File(['hello world'], 'backup.json', { type: 'application/json' })
    await userEvent.upload(screen.getByLabelText('เลือกไฟล์'), file)
    const out = screen.getByTestId('probe-picked').textContent!
    expect(out).toContain('backup.json')
    expect(out).toContain('11')
  })
})
