/**
 * Backup reminder (pure).
 *
 * Due when at least one Entry exists and the reference time — lastBackupAt, or
 * firstUseAt if never backed up — is "more than 30 days ago", defined as:
 * more than 30 local calendar days between the reference's local date and
 * today's local date (day 30 is not due, day 31 is; time of day is ignored).
 */
import { formatDateGregorian, todayLocal } from './dates'

export const BACKUP_REMINDER_DAYS = 30

const DAY_MS = 86_400_000

function dayNumber(epochMs: number): number {
  const [y, m, d] = todayLocal(new Date(epochMs)).split('-').map(Number)
  return Date.UTC(y, m - 1, d) / DAY_MS
}

/** Whole local calendar days from `from`'s date to `to`'s date (negative if `to` is earlier). */
export function calendarDaysBetween(from: number, to: number): number {
  return dayNumber(to) - dayNumber(from)
}

export function isBackupReminderDue(p: {
  lastBackupAt?: number
  firstUseAt: number
  entryCount: number
  now: number
}): boolean {
  if (p.entryCount < 1) return false
  const reference = p.lastBackupAt ?? p.firstUseAt
  return calendarDaysBetween(reference, p.now) > BACKUP_REMINDER_DAYS
}

/** Settings line: "สำรองล่าสุด: 8 ธันวาคม 2026" or "ยังไม่เคยสำรอง". */
export function lastBackupLabel(lastBackupAt: number | undefined): string {
  if (lastBackupAt === undefined) return 'ยังไม่เคยสำรอง'
  return `สำรองล่าสุด: ${formatDateGregorian(todayLocal(new Date(lastBackupAt)))}`
}
