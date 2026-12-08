import { useState } from 'react'
import { markBackedUp, type LedgerSnapshot } from '../../db/backup'
import { BACKUP_MIME, backupFileName, createBackup, serializeBackup } from '../../domain/backup'
import { deliverFile } from './fileDelivery'
import './backup.css'

export type BackupStatus =
  | { kind: 'idle' }
  /** Download fallback: we cannot know whether the owner saved the file, so we ask. */
  | { kind: 'askSaved'; exportedAt: number }
  | { kind: 'saved' }
  | { kind: 'failed' }

/**
 * The Backup action, shared by Settings > ข้อมูล and the reminder banner.
 *
 * `snapshot` is a live copy of all data (useLiveQuery(readLedgerSnapshot)),
 * so `run` — called directly as the button's onClick — builds the JSON and
 * the File and calls navigator.share() synchronously, with no await before
 * it (iOS user activation). lastBackupAt (= the file's exportedAt) is written
 * only after share() resolves, or after the owner answers "ใช่" on the
 * download fallback.
 */
export function useBackup(snapshot: LedgerSnapshot | undefined) {
  const [status, setStatus] = useState<BackupStatus>({ kind: 'idle' })
  const meta = snapshot?.meta

  const record = (exportedAt: number) =>
    markBackedUp(exportedAt).then(
      () => setStatus({ kind: 'saved' }),
      () => setStatus({ kind: 'failed' }),
    )

  const run = () => {
    if (!snapshot || !meta) return
    const exportedAt = Date.now()
    const text = serializeBackup(
      createBackup({ entries: snapshot.entries, categories: snapshot.categories, meta }, exportedAt),
    )
    const delivery = deliverFile(backupFileName(new Date(exportedAt)), text, BACKUP_MIME)

    if (delivery.via === 'download') setStatus({ kind: 'askSaved', exportedAt })
    else if (delivery.via === 'unavailable') setStatus({ kind: 'failed' })
    else {
      setStatus({ kind: 'idle' })
      void delivery.done.then((outcome) => {
        if (outcome === 'shared') return record(exportedAt)
        if (outcome === 'failed') setStatus({ kind: 'failed' })
        // cancelled: silent; busy: a share sheet is already open, ignore this tap
      })
    }
  }

  const answerSaved = (saved: boolean) => {
    if (status.kind !== 'askSaved') return
    if (saved) void record(status.exportedAt)
    else setStatus({ kind: 'idle' })
  }

  return { ready: meta !== undefined, status, run, answerSaved }
}

export function BackupStatusView({ status, onAnswer }: { status: BackupStatus; onAnswer: (saved: boolean) => void }) {
  if (status.kind === 'askSaved') {
    return (
      <div className="bk-confirm" role="alertdialog" aria-labelledby="bk-ask-saved">
        <p id="bk-ask-saved" className="bk-question">
          บันทึกไฟล์สำเร็จหรือไม่?
        </p>
        <p className="muted">ถ้ายังไม่ได้บันทึก ให้แตะปุ่มแชร์ในหน้าแสดงไฟล์ แล้วเลือก “บันทึกไปยังแอปไฟล์”</p>
        <div className="bk-actions">
          <button type="button" className="btn bk-primary" onClick={() => onAnswer(true)}>
            ใช่
          </button>
          <button type="button" className="btn" onClick={() => onAnswer(false)}>
            ไม่
          </button>
        </div>
      </div>
    )
  }
  if (status.kind === 'saved') {
    return (
      <p className="bk-ok" role="status">
        สำรองข้อมูลแล้ว
      </p>
    )
  }
  if (status.kind === 'failed') {
    return (
      <p className="bk-error" role="alert">
        สำรองข้อมูลไม่สำเร็จ ลองอีกครั้ง
      </p>
    )
  }
  return null
}
