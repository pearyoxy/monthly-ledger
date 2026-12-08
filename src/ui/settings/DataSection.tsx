import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { readLedgerSnapshot, restoreBackup } from '../../db/backup'
import { MAX_BACKUP_BYTES, backupErrorMessage, parseBackup, type Backup } from '../../domain/backup'
import { CSV_MIME, buildCsv, csvFileName } from '../../domain/csv'
import { formatDateGregorian, todayLocal } from '../../domain/dates'
import { lastBackupLabel } from '../../domain/reminder'
import { deliverFile, readFileText } from '../backup/fileDelivery'
import { BackupStatusView, useBackup } from '../backup/useBackup'

type RestoreState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'error'; message: string }
  | { kind: 'confirm'; backup: Backup }
  | { kind: 'done'; count: number }

const READ_FAILED = 'อ่านไฟล์ไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง'
const RESTORE_FAILED = 'กู้คืนไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง'
const CSV_FAILED = 'ส่งออก CSV ไม่สำเร็จ ลองอีกครั้ง'

/**
 * Settings > ข้อมูล: Backup (JSON, restorable), Restore, and CSV Export
 * (spreadsheet only, not restorable). A live snapshot of all data is kept so
 * the Backup and CSV tap handlers can build their files synchronously.
 */
export function DataSection() {
  const snapshot = useLiveQuery(() => readLedgerSnapshot(), [])
  const backup = useBackup(snapshot)
  const [restore, setRestore] = useState<RestoreState>({ kind: 'idle' })
  const [csvFailed, setCsvFailed] = useState(false)

  const exportCsv = () => {
    if (!snapshot) return
    const delivery = deliverFile(csvFileName(new Date()), buildCsv(snapshot.entries, snapshot.categories), CSV_MIME)
    setCsvFailed(delivery.via === 'unavailable')
    if (delivery.via === 'share') void delivery.done.then((outcome) => setCsvFailed(outcome === 'failed'))
  }

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const file = input.files?.[0]
    input.value = '' // allow picking the same file again
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) {
      setRestore({ kind: 'error', message: backupErrorMessage('notBackup') })
      return
    }
    setRestore({ kind: 'busy' })
    let text: string
    try {
      text = await readFileText(file)
    } catch {
      setRestore({ kind: 'error', message: READ_FAILED })
      return
    }
    const result = parseBackup(text)
    setRestore(result.ok ? { kind: 'confirm', backup: result.backup } : { kind: 'error', message: backupErrorMessage(result.code) })
  }

  const confirmRestore = async () => {
    if (restore.kind !== 'confirm') return
    const chosen = restore.backup
    setRestore({ kind: 'busy' })
    try {
      await restoreBackup(chosen)
      setRestore({ kind: 'done', count: chosen.entries.length })
    } catch {
      setRestore({ kind: 'error', message: RESTORE_FAILED })
    }
  }

  return (
    <section className="card bk-section" aria-labelledby="bk-heading">
      <h2 id="bk-heading">ข้อมูล</h2>
      <p className="bk-last" data-testid="last-backup">
        {snapshot?.meta ? lastBackupLabel(snapshot.meta.lastBackupAt) : '…'}
      </p>

      <button type="button" className="btn bk-primary" disabled={!backup.ready} onClick={backup.run}>
        สำรองข้อมูล
      </button>
      <BackupStatusView status={backup.status} onAnswer={backup.answerSaved} />

      <label className="btn file-btn">
        กู้คืนข้อมูล
        {/* No `accept`: on iOS a filter can grey out .json files in Files (probe used none). */}
        <input type="file" onChange={onPick} disabled={restore.kind === 'busy'} />
      </label>
      {restore.kind === 'confirm' && (
        <div className="bk-confirm bk-confirm-danger" role="alertdialog" aria-labelledby="bk-restore-q">
          <p id="bk-restore-q" className="bk-question">
            กู้คืนข้อมูลจากไฟล์นี้?
          </p>
          <p>
            ไฟล์นี้มี {restore.backup.entries.length} รายการ (สำรองเมื่อ{' '}
            {formatDateGregorian(todayLocal(new Date(restore.backup.exportedAt)))})
          </p>
          <p>ข้อมูลทั้งหมดในเครื่องตอนนี้ ({snapshot?.entries.length ?? 0} รายการ) จะถูกแทนที่ด้วยข้อมูลในไฟล์</p>
          <div className="bk-actions">
            <button type="button" className="btn bk-danger" onClick={confirmRestore}>
              กู้คืน
            </button>
            <button type="button" className="btn" onClick={() => setRestore({ kind: 'idle' })}>
              ยกเลิก
            </button>
          </div>
        </div>
      )}
      {restore.kind === 'error' && (
        <p className="bk-error" role="alert">
          {restore.message}
        </p>
      )}
      {restore.kind === 'done' && (
        <p className="bk-ok" role="status">
          กู้คืนข้อมูลแล้ว ({restore.count} รายการ)
        </p>
      )}

      <button type="button" className="btn" disabled={!snapshot} onClick={exportCsv}>
        ส่งออก CSV
      </button>
      {csvFailed && (
        <p className="bk-error" role="alert">
          {CSV_FAILED}
        </p>
      )}

      <p className="muted">ไฟล์สำรอง (.json) ใช้กู้คืนข้อมูลได้ · ไฟล์ CSV ใช้เปิดดูใน Excel หรือ Numbers และใช้กู้คืนไม่ได้</p>
    </section>
  )
}
