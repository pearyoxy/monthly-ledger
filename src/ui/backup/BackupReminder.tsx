import { useLiveQuery } from 'dexie-react-hooks'
import { readLedgerSnapshot } from '../../db/backup'
import { countEntries } from '../../db/entries'
import { getMeta } from '../../db/meta'
import { isBackupReminderDue } from '../../domain/reminder'
import { BackupStatusView, useBackup } from './useBackup'

/**
 * Entries-tab banner (Global Constraints): shown when lastBackupAt — or
 * firstUseAt if never backed up — is more than 30 days ago and at least one
 * Entry exists. Its button runs Backup; once lastBackupAt is recorded the
 * condition is false and the banner unmounts.
 */
export function BackupReminder() {
  const state = useLiveQuery(async () => ({ meta: await getMeta(), entryCount: await countEntries() }), [])
  const meta = state?.meta
  if (!state || !meta) return null
  const due = isBackupReminderDue({
    lastBackupAt: meta.lastBackupAt,
    firstUseAt: meta.firstUseAt,
    entryCount: state.entryCount,
    now: Date.now(),
  })
  if (!due) return null
  return <ReminderBanner neverBackedUp={meta.lastBackupAt === undefined} />
}

function ReminderBanner({ neverBackedUp }: { neverBackedUp: boolean }) {
  // Only read all data while the banner is actually shown.
  const snapshot = useLiveQuery(() => readLedgerSnapshot(), [])
  const backup = useBackup(snapshot)
  return (
    <div className="bk-reminder" role="region" aria-label="เตือนสำรองข้อมูล">
      <p>
        {neverBackedUp ? 'ยังไม่เคยสำรองข้อมูล' : 'ไม่ได้สำรองข้อมูลเกิน 30 วันแล้ว'} — ข้อมูลอยู่ในเครื่องนี้เท่านั้น
      </p>
      <button type="button" className="btn bk-primary" disabled={!backup.ready} onClick={backup.run}>
        สำรองข้อมูล
      </button>
      <BackupStatusView status={backup.status} onAnswer={backup.answerSaved} />
    </div>
  )
}
