import { useState } from 'react'

/**
 * TEMPORARY file I/O probe (Task 1 -> removed in Task 6). Purpose: learn on the
 * owner's iPhone which of share / <a download> / file input work in the
 * installed app (research open items 1-4).
 */

const SAMPLE_NAME = 'monthly-ledger-probe.json'

function sampleJson(): string {
  return JSON.stringify({ app: 'monthly-ledger-probe', createdAt: new Date().toISOString(), note: 'ทดสอบไฟล์' }, null, 2)
}

type NavShare = {
  canShare?: (data: { files: File[] }) => boolean
  share?: (data: { files: File[]; title?: string }) => Promise<void>
}

export function ProbeSection({ persisted }: { persisted: boolean | undefined }) {
  const [canShareText, setCanShareText] = useState('ยังไม่ได้ทดสอบ')
  const [shareResult, setShareResult] = useState('ยังไม่ได้ทดสอบ')
  const [downloadResult, setDownloadResult] = useState('ยังไม่ได้ทดสอบ')
  const [picked, setPicked] = useState('ยังไม่ได้เลือกไฟล์')

  // Everything up to navigator.share() runs synchronously inside the tap
  // handler so the user activation is still valid (research §4).
  const onShare = () => {
    const nav = navigator as unknown as NavShare
    const json = new File([sampleJson()], SAMPLE_NAME, { type: 'application/json' })
    const text = new File([sampleJson()], SAMPLE_NAME, { type: 'text/plain' })
    if (typeof nav.canShare === 'function') {
      setCanShareText(
        `application/json: ${String(nav.canShare({ files: [json] }))} · text/plain: ${String(nav.canShare({ files: [text] }))}`,
      )
    } else {
      setCanShareText('ไม่รองรับ canShare')
    }
    if (typeof nav.share !== 'function') {
      setShareResult('ไม่รองรับ navigator.share')
      return
    }
    setShareResult('กำลังเปิดหน้าต่างแชร์…')
    nav
      .share({ files: [json], title: SAMPLE_NAME })
      .then(() => setShareResult('สำเร็จ (share resolved)'))
      .catch((e: unknown) => setShareResult(`ไม่สำเร็จ: ${e instanceof Error ? e.name : String(e)}`))
  }

  const onDownload = () => {
    try {
      const url = URL.createObjectURL(new Blob([sampleJson()], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = SAMPLE_NAME
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setDownloadResult('สั่งดาวน์โหลดแล้ว — ตรวจสอบว่าบันทึกลง Files ได้และชื่อไฟล์ถูกต้อง')
    } catch (e) {
      setDownloadResult(`ไม่สำเร็จ: ${e instanceof Error ? e.name : String(e)}`)
    }
  }

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    setPicked(f ? `${f.name} — ${f.size} ไบต์` : 'ไม่ได้เลือกไฟล์')
  }

  return (
    <section className="card">
      <h2>ทดสอบไฟล์</h2>
      <p className="muted">ส่วนทดสอบชั่วคราว ใช้ตรวจว่าแอปที่ติดตั้งบนไอโฟนบันทึก/เปิดไฟล์ได้อย่างไร</p>

      <p data-testid="probe-persist">persist() / persisted(): {persisted === undefined ? '…' : String(persisted)}</p>

      <button type="button" className="btn" onClick={onShare}>
        แชร์ไฟล์ตัวอย่าง
      </button>
      <p data-testid="probe-canshare">canShare: {canShareText}</p>
      <p data-testid="probe-share-result">ผลการแชร์: {shareResult}</p>

      <button type="button" className="btn" onClick={onDownload}>
        ดาวน์โหลดไฟล์ตัวอย่าง
      </button>
      <p data-testid="probe-download-result">ผลการดาวน์โหลด: {downloadResult}</p>

      <label className="btn file-btn">
        เลือกไฟล์
        <input type="file" onChange={onPick} />
      </label>
      <p data-testid="probe-picked">ไฟล์ที่เลือก: {picked}</p>
    </section>
  )
}
