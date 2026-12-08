# Task 6 report: Backup, Restore, CSV Export, reminder

Branch `worktree-agent-ae5e25a49b598f8b0` (worktree `.claude/worktrees/agent-ae5e25a49b598f8b0`). Status: DONE_WITH_CONCERNS (concerns at the end; none block the checklist).

## Files

New (owned)
- Domain (pure): `src/domain/backup.ts` (`createBackup`, `serializeBackup`, `backupFileName`, `parseBackup`, `backupErrorMessage`, `MAX_BACKUP_BYTES`), `src/domain/csv.ts` (`buildCsv`, `formatCsvAmount`, `csvFileName`), `src/domain/reminder.ts` (`calendarDaysBetween`, `isBackupReminderDue`, `lastBackupLabel`)
- DB: `src/db/backup.ts` (`readLedgerSnapshot`, `restoreBackup`, `markBackedUp`)
- UI: `src/ui/backup/fileDelivery.ts` (share / text-plain retry / `<a download>`; `readFileText`), `src/ui/backup/useBackup.tsx` (Backup action hook + `BackupStatusView`), `src/ui/backup/BackupReminder.tsx`, `src/ui/backup/backup.css` (all classes `bk-`)
- Tests: `src/domain/{backup,csv,reminder}.test.ts`, `src/db/backup.test.ts`, `src/ui/backup/{fileDelivery.test.ts,BackupReminder.test.tsx}`, `src/ui/settings/DataSection.test.tsx`, `e2e/backup.spec.ts`

Modified (owned)
- `src/ui/settings/DataSection.tsx`: the real section (was a stub).
- `README.md`: Thai section "สำรองและกู้คืนข้อมูล" (Backup, Restore, CSV Export); replaces the Task 1 placeholder line.
- Removed `src/ui/settings/ProbeSection.tsx` and `ProbeSection.test.tsx`.

Shared files touched (minimal)
- `src/ui/entries/EntriesScreen.tsx`: +2 lines (import `BackupReminder`; render `<BackupReminder />` as the first child of the fragment, above the Month header). No other change.
- `src/ui/settings/SettingsScreen.tsx`: -2 lines (ProbeSection import and element).
- `src/ui/settings/SettingsScreen.test.tsx`: the assertion on the probe heading "ทดสอบไฟล์" now asserts the "ข้อมูล" heading and that "ทดสอบไฟล์" is gone.
- `e2e/offline.spec.ts`: same one-line swap (`'ทดสอบไฟล์'` to `'ข้อมูล', exact: true`; `exact` is needed because "พื้นที่จัดเก็บข้อมูล" also contains ข้อมูล).

Not touched: Category or Summary code, `src/db/{schema,entries,categories,meta}.ts`, `src/index.css`, `App.tsx`.

## Mechanism and how user activation is preserved

`deliverFile(name, content, mime)` (in `src/ui/backup/fileDelivery.ts`) is a plain function, not `async`. It builds the `File` and calls `navigator.share({ files: [file] })` before it returns. It follows the mechanism sentence from Task 2:
1. `canShare({files:[File(mime)]})` true: share that file (`application/json` for Backup, `text/csv` for CSV).
2. Otherwise `canShare` with the same bytes and name as `text/plain`: share that.
3. Otherwise (refused, or no `share`/`canShare`): `<a download>` with a Blob URL (revoked after 60 s).
No `title`/`text` is passed, because the probe showed LINE posts them as an extra message.

Data is read ahead of time. `DataSection` keeps `useLiveQuery(readLedgerSnapshot)`, where `readLedgerSnapshot` reads entries, categories and meta in one read-only transaction so the three tables are consistent with each other. The reminder banner does the same, but only while it is shown. The tap handler (`useBackup().run`, `DataSection.exportCsv`) uses the snapshot it already has: `Date.now()`, then `createBackup`, `JSON.stringify`, `new File`, then `share()`, all in the click's call stack with no `await`. The buttons stay disabled until the snapshot (and meta) has loaded. The snapshot is current because Dexie re-runs the live query after every committed write. The only stale window is the few milliseconds between a commit and the re-query (see Concerns).

Outcomes: resolve gives `shared` and sets `lastBackupAt = exportedAt`. `AbortError` gives `cancelled`: silent, nothing set. `InvalidStateError` gives `busy` (a share sheet is already open; the tap is ignored, so no app-level lock can get stuck). Any other rejection, or a synchronous throw, gives `failed`: a Thai error, nothing set. On the download path the app asks "บันทึกไฟล์สำเร็จหรือไม่?" and sets `lastBackupAt` only on "ใช่". CSV never touches `lastBackupAt` and never asks.

Evidence that `share()` runs inside the tap:
- Unit/component: `clickAndCountSyncShares` registers a `document` click listener, which runs after React's handler and before any microtask, and records `share.mock.calls.length`. It must be 1. This covers Backup (json and text/plain), CSV, and the banner button.
- Real Chromium (`e2e/backup.spec.ts`): a recording `navigator.share` stores `navigator.userActivation.isActive` at call time. It is `true` for both Backup and CSV.
- Mutation check: adding one `await Promise.resolve()` before `deliverFile` in `useBackup.run` and `exportCsv` made 8 tests fail. Reverted.

## Commands and exit codes (final tree)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | fresh worktree install |
| `npm run build` | 0 | `tsc -b` (app + e2e) + vite build, SW 15 precache entries |
| `npm test` | 0 | vitest: 28 files passed, 1 skipped; 315 passed / 7 skipped; then the built-in TZ passes (11 files, 155 passed / 3 skipped each zone) |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon over `src/domain` (includes the three new domain files): 11 files, 155 passed / 3 skipped each |
| `npm run e2e` | 0 | build + Playwright chromium: 12 passed (9 existing + 3 new in `e2e/backup.spec.ts`) |
| `grep -rn ProbeSection src` | 1 | no output (empty, as required) |
| `npm run check:precache` / `npm run check:urls` | 0 / 0 | extra: all files precached; no unrecognised URLs |
| `npx playwright test e2e/backup.spec.ts --repeat-each=8` | 0 | 24 passed (stability check of the new spec) |

Baseline before my changes: `npx vitest run` gave 22 files, 188 passed. New test counts: `domain/backup` 56, `domain/csv` 7, `domain/reminder` 14, `db/backup` 12, `ui/backup/fileDelivery` 14, `ui/settings/DataSection` 23, `ui/backup/BackupReminder` 8 (134 new; the 7 ProbeSection tests were removed with the probe).

One `npm run e2e` run failed in a Task 5 spec (`categories.spec.ts`, "add, rename and reorder persist across a reload"). It is a pre-existing race, not caused by this task. Details are under Concerns.

TDD: every test file was written first and run red: the domain (3 files), db and UI files all failed with "Failed to resolve import" (23 DataSection tests failed with "Unable to find role=region ข้อมูล"). The implementation then made them green. Two mutation checks show the key tests are not vacuous:
- Removing the Dexie transaction from `restoreBackup` made all 3 atomicity tests fail.
- Inserting an `await` before `share()` made 8 tests fail.
Both mutations were reverted.

## Checklist to evidence

- [x] **Round trip.** `src/db/backup.test.ts` "round trip". A realistic phone is seeded: 14 defaults plus a custom Category, one renamed with a new icon, one hidden with an Entry in it, Entries in EUR and THB, a note with a comma, quote and newline, a leap-day date, `lastCurrency` THB, `lastBackupAt`, `persisted`/`persistRequested` true. Then `readLedgerSnapshot`, `createBackup`, `serializeBackup`, `parseBackup`, `restoreBackup`.
  - Same phone, after deleting/adding/renaming and clearing tables: `entries` and `categories` deep-equal the original, ids included.
  - New phone (fresh DB with its own default Category ids): deep-equal too, with no leftover defaults.
  - Meta: `firstUseAt` and `lastCurrency` from the file, `lastBackupAt` = the file's `exportedAt`, `persisted`/`persistRequested`/`id` keep the target's values (tested with `persisted` false and true, and with `persistRequested` absent). A file without `lastCurrency` clears the device's `lastCurrency`.
  - The same round trip through the UI: `DataSection.test.tsx` "validates, asks with the Entry count, and replaces all data on confirm (meta per rule)".
  - In real Chromium: `e2e/backup.spec.ts` (download, change data, Restore, reload).
- [x] **Rejections leave data unchanged.**
  - Domain, `src/domain/backup.test.ts`: unparseable JSON (5 inputs); non-object root (`[]`, `null`, string, number, boolean); wrong or missing `app` (4); unknown or missing `schemaVersion` (`0`, `2`, `"1"`, `1.5`, `null`, missing); missing or non-array `entries`/`categories` and missing/non-object `meta`; bad `exportedAt`; bad meta fields.
  - One case per validation rule (38 in `it.each`):
    - unique ids (Entry and Category)
    - Entry `kind` and `currency` outside the enum
    - `amountMinor` zero, negative, fractional, string, or unsafe
    - `date` in the wrong format, with a time, Feb 30, Feb 29 in a non-leap year, month 13, or not a string
    - `categoryId` missing, not in `categories`, or of the other kind
    - Category name empty, blank, or not a string; Category kind outside the enum
    - structural checks (see decisions)
  - UI, `DataSection.test.tsx` `it.each` (7 files: invalid JSON, non-object root, wrong app, unknown schemaVersion, amountMinor 0, Feb 30, missing arrays): each shows the exact Thai message in `role="alert"`, shows no confirmation dialog, and a full dump of entries, categories and meta is deep-equal before and after. Also an oversize file (>20 MB) is refused without being read.
  - e2e: the probe-style file `{"app":"monthly-ledger-probe"}` is rejected and the data stays.
- [x] **Atomic Restore.** `src/db/backup.test.ts` "Restore is atomic": (1) duplicate Entry ids injected after validation make `entries.bulkAdd` throw after both tables were cleared; (2) a Dexie `creating` hook throws on the 3rd Category, after Entries were cleared and re-inserted and Categories cleared; (3) the meta write throws (last step). In each case the target's entries, categories and meta are deep-equal to before. UI: a hook failure during confirm shows "กู้คืนไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง" and the data is unchanged. A mutation without the transaction makes all three fail.
- [x] **CSV.** `src/domain/csv.test.ts`:
  - BOM: the string starts with U+FEFF and the UTF-8 bytes start `EF BB BF`.
  - Header is exact.
  - Thai text survives encode/decode.
  - Notes and a Category name containing a comma, a quote, `\n`, `\r\n`, a lone `"` or a lone `,` are quoted with doubled quotes; an independent RFC 4180 reader in the test parses them back to the original strings (6 cells per row); plain cells stay bare.
  - Amounts: `1234.56`, `0.05`, `90071992547409.91`.
  - One row per Entry, sorted, CRLF line ends.
  - UI: the shared CSV `File` is `text/csv`, named `monthly-ledger-2027-01-15.csv`, and its bytes are checked exactly.
  - e2e: the downloaded file's bytes are checked exactly.
- [x] **Reminder.** `src/domain/reminder.test.ts`:
  - With a prior Backup: 29 days false, 30 days false (even at 23:59), 31 days true (from 00:00).
  - Never backed up (`firstUseAt`): 29/30/31 days the same.
  - `lastBackupAt` takes precedence over `firstUseAt`.
  - A Backup at 23:59 counts by its date.
  - 0 Entries never shows it; a future reference is not due.
  - Exact across DST changes (2027-03-28 and 2027-10-31).
  - These run in the default zone and under both TZ passes.
  - UI (`BackupReminder.test.tsx`): the same 29/30/31 boundaries through the rendered banner with and without a prior Backup, plus the Thai text per case, mounting on the Entries tab, the button running Backup (synchronous share), the banner disappearing after resolve, staying after a cancel, and disappearing only after "ใช่" on the download path.
  - e2e with `page.clock`: hidden at 30 days, shown at 31, gone after Backup and after a reload.
- [x] **Share path tests with mocked `navigator.share`/`canShare`.**
  - `fileDelivery.test.ts`: resolve, AbortError, InvalidStateError, other errors, synchronous throw, json refused then text/plain (same name and bytes), both refused then download, no `share` then download, `share` without `canShare` then download, throwing `canShare`, download failing gives "unavailable", the anchor mechanics, and revoking the URL.
  - `DataSection.test.tsx`: resolve (and `lastBackupAt` unset while pending), AbortError silent, NotAllowedError shows an error, json refused then text/plain, no share then download, "ไม่" then "ใช่", and `canShare` refusing both types gives download.
- [x] **Settings line.** "ยังไม่เคยสำรอง" / "สำรองล่าสุด: 8 ธันวาคม 2026" (ค.ศ., local date) in `reminder.test.ts` and `DataSection.test.tsx`; it updates after a Backup and after a Restore.
- [x] **ProbeSection removed.** `grep -rn ProbeSection src` returns nothing.
- [x] **README.** Thai Backup/Restore/CSV section.

## Decisions not stated by the spec

1. **`exportedAt` is epoch milliseconds** (a number), the same unit as `lastBackupAt`/`firstUseAt`/`createdAt`, so Restore can copy it as is. It is a timestamp, not a local date, so no `toISOString()` is involved anywhere. The file names use `todayLocal`.
2. **Backup `meta` = `{ firstUseAt, lastCurrency? }` only.** `id`, `persisted` and `persistRequested` describe the device; `lastBackupAt` is represented by `exportedAt`, which Restore uses. Restore builds a fresh meta row: file `firstUseAt`, file `lastCurrency` (removed if absent in the file), `lastBackupAt = exportedAt`, and the device's `persisted` (false if somehow no row) and `persistRequested` (kept only if present).
3. **After a successful Backup, `lastBackupAt` is set to the file's `exportedAt`** (taken at tap time), not to the moment the share resolved. "สำรองล่าสุด" therefore describes the data in the newest file, and restoring that file gives back the same `lastBackupAt`.
4. **"More than 30 days ago"** means more than 30 local calendar days between the reference's local date and today's local date. Day 30 is not due; day 31 is due from 00:00. Time of day is ignored, which keeps DST and late-evening Backups predictable. `now` is read at render time.
5. **CSV cells.**
   - `kind` is `income`/`expense`.
   - `category` is the Category's Thai name (empty if the row were missing).
   - `amount` is unsigned with exactly 2 decimals, computed with integer arithmetic (no float rounding); the sign is carried by `kind`.
   - `note` is the note or empty.
   - Rows are sorted oldest date first, then `createdAt`; lines end with CRLF (RFC 4180), and the file also ends with CRLF.
   - Hidden Categories' Entries are included (all Entries).
6. **Validation beyond the spec's list**, all needed so that nothing malformed reaches IndexedDB or the UI:
   - ids are non-empty strings
   - `note` is absent or a string
   - `createdAt`/`updatedAt`/`exportedAt`/`meta.firstUseAt` are non-negative safe integers
   - `meta.lastCurrency` is absent or in the enum
   - Category `icon` is a non-empty string, `hidden` a boolean, `order` a safe integer
   - a leading BOM is tolerated
   Unknown fields are dropped: every row is rebuilt from known fields. Duplicate Category names are not checked (not in the spec; the app already prevents them). Icons are not checked against the 30-emoji pick-set.
7. **Thai error per class:** not JSON / not an object / wrong app share one message; unknown version has its own; anything else is "corrupt or incomplete". Each says existing data was not changed. English `detail` strings exist only for tests and are never shown.
8. **Size guard:** files over 20 MB are refused before reading (with the "not a Backup of this app" message). A year of Entries is well under 1 MB.
9. **Confirmation dialog** states the file's Entry count (required) plus the Backup date and the current Entry count that will be replaced. This helps avoid restoring an older file by mistake.
10. **The file picker has no `accept`**, as in the probe. Its value is cleared after each pick so the same file can be chosen again.
11. **No automatic download fallback after a failed share.** A rejected `share()` (other than Abort/InvalidState) shows "สำรองข้อมูลไม่สำเร็จ ลองอีกครั้ง". The user activation is gone by then, so a programmatic download is not reliable. The probe showed that share works.
12. **JSON is written with 1-space indentation** so it is readable in a Files preview at little size cost.
13. **No runtime self-check of a Backup before sharing.** The app's own invariants (category kind matches Entry kind via `validateDraft`, names non-empty via Task 5, dates validated, primary keys unique) mean app-produced files always pass validation, and the round-trip tests prove it for realistic data.

## Thai copy introduced (spec-given strings marked *spec*; please review)

- Section heading `ข้อมูล` *spec*; buttons `สำรองข้อมูล` *spec*, `กู้คืนข้อมูล` *spec*, `ส่งออก CSV` *spec*
- Last Backup: `สำรองล่าสุด: <d เดือน yyyy>` *spec format*, `ยังไม่เคยสำรอง` *spec*
- Download question `บันทึกไฟล์สำเร็จหรือไม่?` *spec*, answers `ใช่` *spec* / `ไม่`; hint `ถ้ายังไม่ได้บันทึก ให้แตะปุ่มแชร์ในหน้าแสดงไฟล์ แล้วเลือก “บันทึกไปยังแอปไฟล์”`
- Backup results: `สำรองข้อมูลแล้ว`, `สำรองข้อมูลไม่สำเร็จ ลองอีกครั้ง`
- Restore dialog: `กู้คืนข้อมูลจากไฟล์นี้?`, `ไฟล์นี้มี N รายการ (สำรองเมื่อ <date>)`, `ข้อมูลทั้งหมดในเครื่องตอนนี้ (M รายการ) จะถูกแทนที่ด้วยข้อมูลในไฟล์`, buttons `กู้คืน`, `ยกเลิก`
- Restore results: `กู้คืนข้อมูลแล้ว (N รายการ)`, `กู้คืนไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง`, `อ่านไฟล์ไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง`
- Validation errors: `ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง`, `ไฟล์สำรองนี้มาจากแอปเวอร์ชันที่ไม่รองรับ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง`, `ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง`
- CSV error: `ส่งออก CSV ไม่สำเร็จ ลองอีกครั้ง`
- Section hint: `ไฟล์สำรอง (.json) ใช้กู้คืนข้อมูลได้ · ไฟล์ CSV ใช้เปิดดูใน Excel หรือ Numbers และใช้กู้คืนไม่ได้`
- Reminder banner (region label `เตือนสำรองข้อมูล`): `ยังไม่เคยสำรองข้อมูล — ข้อมูลอยู่ในเครื่องนี้เท่านั้น` / `ไม่ได้สำรองข้อมูลเกิน 30 วันแล้ว — ข้อมูลอยู่ในเครื่องนี้เท่านั้น`, button `สำรองข้อมูล`
- README section "สำรองและกู้คืนข้อมูล" (steps for Backup, Restore, CSV Export; keep the file in iCloud Drive).

## Security considerations

- **Restore input is untrusted.** It passes through a size cap, then `JSON.parse` in try/catch, then full validation. Every row is rebuilt from validated known fields, so `__proto__` or extra keys never reach IndexedDB. Only after the confirmation does one transaction replace the data. Restored strings are rendered by React as text, so names or notes cannot inject HTML.
- **No network** is involved: files stay on the phone or go wherever the owner sends them through the share sheet. `check:urls` passes, and the offline e2e still asserts no foreign request.
- **Logging:** nothing is logged; error details are not shown or logged.
- **Least privilege:** Restore touches only the three app tables in this app's `monthly-ledger` database. Blob URLs are revoked after 60 s.
- **CSV formula injection** (a note starting with `=`, `+`, `-` or `@`): not mitigated on purpose. The only author of the data is the owner, and prefixing cells would alter the data. Worth knowing if the CSV is ever shared with others.

## Deviations

- Shared files touched beyond the dispatch list: `SettingsScreen.test.tsx` and `e2e/offline.spec.ts` (one assertion each), because both asserted the removed probe heading.
- `e2e/backup.spec.ts` added (not requested) because real IndexedDB, Blob, FileReader, `<a download>`, user activation and `page.clock` are only meaningful in a real browser.

## Concerns / for the reviewer

1. **Flaky Task 5 e2e, pre-existing.** `categories.spec.ts` "add, rename and reorder persist across a reload" taps บันทึก and calls `page.reload()` immediately, without waiting for the renamed row. The reload can beat the rename's commit. Measured with `--repeat-each=20`: 7/20 failures on this branch, and also 7/20 with `DataSection` temporarily unmounted, so it is not caused by this task's live snapshot. Fix (one line, Task 5's file, not changed here): `await expect(income.getByRole('button', { name: /ขายของออนไลน์ แก้ไข$/ })).toBeVisible()` before the reload. The final `npm run e2e` run was 12/12.
2. **Not verified on the iPhone.** iOS behaviour still to confirm in Task 7:
   - the share sheet from the real Backup button
   - share resolving after Save to Files
   - the text/plain retry (not exercised on the device because json was accepted)
   - the download preview plus the question
   - the picker with the real Backup file
3. **Snapshot staleness window.** The file is built from the live snapshot, which lags a committed write by one live-query re-run (milliseconds). A tap in that window would export the state from just before that write. This is practically impossible on the Settings tab (writes there are Category edits) and very unlikely on the banner.
4. **"Shared" is not the same as "saved".** `share()` also resolves when the owner sends the file to LINE, Mail, Copy and so on. Per the spec that sets `lastBackupAt`; the README tells the owner to choose Save to Files.
5. The reminder's `now` is evaluated on render (live-query changes and tab switches). A banner does not appear by itself at midnight while the app stays open on the Entries tab; it appears on the next render.
6. A Restore whose file is more than 30 days old shows the reminder immediately (its `lastBackupAt` = the file's old `exportedAt`). This is correct per the rule, but the owner may find it surprising.
