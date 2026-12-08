# Task 6 review (tier 1) - Backup, Restore, CSV Export, reminder

Verdict: **PASS**. Blocking findings: none. Advisory findings: 9.

Reviewed: commit 3822662 against base b6f9da7, in the worktree on branch `worktree-agent-ae5e25a49b598f8b0`. Risk gate: high (data loss).
Spec source: the plan on `main` (a0699bf), which carries the Task 2 rewrite of Task 6 and the "Device probe results". The worktree's own copy of the plan predates Task 2 and still has the placeholder. The worker followed the rewritten mechanism.

## Verification (run by me, final tree)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | |
| `npm run build` | 0 | tsc -b + vite build, precache 15 entries |
| `npm test` | 0 | 28 files passed, 1 skipped; 315 passed, 7 skipped; built-in TZ passes 11 files, 155 passed, 3 skipped each |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon: 11 files, 155 passed, 3 skipped each |
| `npm run e2e` | 0 | 12 passed (3 new in `e2e/backup.spec.ts`) |
| `npx playwright test e2e/categories.spec.ts -g "add, rename" --repeat-each=20` | 1 | 5 failed, 15 passed: Task 5 flake reproduced (see below) |
| same spec with the proposed fix, as a temporary copy `e2e/zz-tmp-fix.spec.ts`, `--repeat-each=30` | 0 | 30/30 passed; the temporary file was removed and `git status` is clean apart from the untracked package file |

I did not re-run the worker's mutation checks. I confirmed by reading that the atomicity hooks run inside the transaction and the sync-share check is a real listener-based probe (see below).

## Spec compliance (focus items)

1. **share() inside the tap, no async gap: OK.**
   - `deliverFile` (`src/ui/backup/fileDelivery.ts:77`) is a plain function. It builds the `File`, calls `canShare` (sync) and then `share` before returning.
   - `useBackup.run` (`src/ui/backup/useBackup.tsx:38`) does `Date.now()`, `createBackup`, `JSON.stringify` and `deliverFile` with no `await`. It uses the live snapshot already in memory.
   - The reminder banner passes the same `backup.run` as `onClick` (`src/ui/backup/BackupReminder.tsx:41`), so it is the same path.
   - The CSV handler (`DataSection.tsx` `exportCsv`) is also sync.
   - Buttons are disabled until the snapshot has loaded.
   - Tests: a document click listener asserts `share` was called before any microtask, for Backup (json and text/plain), CSV and the banner. The Chromium e2e records `navigator.userActivation.isActive === true` at call time for Backup and CSV.
   - Payload is `{ files }` only (no title or text), as the probe requires.
2. **`lastBackupAt` only on resolve or "ใช่": OK.**
   - `useBackup.tsx:52-56`: only the `'shared'` outcome calls `record`.
   - `AbortError` gives `cancelled` (silent, nothing set). `InvalidStateError` gives `busy` (ignored). Other errors show a Thai error and set nothing.
   - The download path sets it only after "ใช่"; "ไม่" returns to idle.
   - `markBackedUp` updates only `lastBackupAt`.
3. **Restore transaction: OK.**
   - `restoreBackup` (`src/db/backup.ts:30`) uses one `rw` transaction over entries, categories and meta, with only Dexie operations inside: clear, clear, bulkAdd, bulkAdd, meta.put. Any throw aborts the whole IndexedDB transaction.
   - Validation (`parseBackup`) completes fully, and the user confirms, before `restoreBackup` is called. Nothing is written on the reject path.
   - The atomicity tests (`src/db/backup.test.ts:145-197`) inject failures inside the transaction: a duplicate id in `bulkAdd` after both clears, a Dexie `creating` hook throwing on the 3rd Category after Entries were replaced, and a meta hook throwing on the last step. Each compares a full dump before and after, so they are real.
4. **Validation completeness (`src/domain/backup.ts`): OK.**
   - `app`, `schemaVersion === 1`; unique ids for both categories and entries.
   - Entry: kind and currency enums; `amountMinor` a positive safe integer; date matches the regex and `isValidDateString` (which also rejects year < 100, consistent with the app's own form); `categoryId` exists with the same kind.
   - Category: name non-empty after trim; kind enum; also icon, hidden and order.
   - Rows are rebuilt from known fields, so `__proto__` and unknown keys are dropped. Ids go through Set and Map only.
   - A BOM is tolerated. A 20 MB cap is applied before reading.
5. **Backup completeness: OK.**
   - `readLedgerSnapshot` reads all entries, all categories (hidden included) and meta in one read transaction. `createBackup` passes them through unfiltered. A test covers an Entry in a hidden Category.
   - Meta is `{ firstUseAt, lastCurrency? }` only. `id`, `persistRequested`, `persisted` and `lastBackupAt` are excluded. Restore keeps the device's `persisted` and `persistRequested` and `id`, and takes `firstUseAt`, `lastCurrency` and `lastBackupAt = exportedAt` from the file. All of this follows the Global Constraints and the session rule.
6. **CSV: OK.**
   - U+FEFF BOM, exact header, RFC 4180 quoting for comma, quote, CR and LF, CRLF line ends.
   - Integer-arithmetic amount (`1234.56`), all Entries, Category name resolved from all Categories (hidden included), local-date file name via `todayLocal`.
   - The e2e checks the downloaded bytes.
7. **Reminder: OK, with one interpretation note (A1).**
   - 29 and 30 days are not due; 31 is due. Behaviour is the same with and without a prior Backup. `lastBackupAt` takes precedence over `firstUseAt`. Needs at least one Entry.
   - It disappears after a Backup because `lastBackupAt` is updated and the live query re-renders.
8. **README Thai Backup/Restore section: present and accurate** (Save to Files, Restore steps, replace-all warning, CSV not restorable).
9. **Probe removal: OK.** `ProbeSection` and its test are deleted, its import is gone, and `grep` finds no reference.
10. **Mechanism sentence: OK.**
   - json first, then text/plain with the same name, then `<a download>`.
   - No `accept` on the file input.
   - Thai strings match the spec ("บันทึกไฟล์สำเร็จหรือไม่?", "ยังไม่เคยสำรอง", "สำรองล่าสุด: ...").
11. **Local dates never via `toISOString()`: OK.** I found no use in the new code. `exportedAt` is epoch ms.
12. **Shared-file edits: minimal and justified.**
   - `EntriesScreen.tsx` +2 lines (import plus `<BackupReminder />` as first child).
   - `SettingsScreen.tsx` -2 lines (probe import and element).
   - One assertion each in `SettingsScreen.test.tsx` and `e2e/offline.spec.ts`; both asserted the removed probe heading.
   - No other Task 3/4/5 files touched.

## Task 5 flaky e2e: claim and proposed fix

- **Reproduced.** `npx playwright test e2e/categories.spec.ts -g "add, rename" --repeat-each=20` gave 5/20 failures on this branch. The worker measured 7/20 on this branch and also with DataSection unmounted, so Task 6 is not the cause.
- **Cause is plausible and consistent with the code.** The test clicks บันทึก and calls `page.reload()` at once. In `CategoryEditor.save`, `onClose()` runs only after `await updateCategory(...)`, and the row text comes from a Dexie live query, so nothing the test awaits guarantees the rename transaction has committed. A reload during the commit can abort it.
- **Proposed fix is correct.** Adding `await expect(income.getByRole('button', { name: /ขายของออนไลน์ แก้ไข$/ })).toBeVisible()` before `page.reload()` passed 30/30 in my temporary copy. The row only shows the new name after the commit, via the live query. Waiting for the editor to close would also work.
- **Ownership.** This is Task 5's file. The worker rightly did not change it; the session should apply the one-line change when merging.

## Findings (all advisory)

| # | Sev | Conf | Location | Finding |
|---|---|---|---|---|
| A1 | low | high | `src/domain/reminder.ts:30` | "More than 30 days ago" is implemented as more than 30 local calendar days between dates. A literal elapsed-time reading (a Backup at 00:00 on day D is more than 30 days old at 00:00:01 on D+30) would show the banner up to about 24 h earlier. It is documented, deterministic and satisfies the 29/30/31 test. The session should confirm the interpretation is acceptable. |
| A2 | low | medium | `src/db/backup.ts:30`, `src/domain/backup.ts` (`parseBackup`) | A structurally valid file with `categories: []` (and `entries: []`) is accepted and replaces everything. The app then has no Categories and never re-seeds, because the meta row marks it as seeded. The confirmation dialog states the Entry count (0) but not the Category count. The owner can add Categories again, so this is recoverable, but an empty-categories file is a likely sign of a wrong file. Consider rejecting it, or warning. |
| A3 | low | medium | `src/ui/backup/useBackup.tsx:43` | The worker's decision 13: no self-check of the generated Backup. A cheap synchronous `parseBackup(text)` before `deliverFile` would not break user activation, and would catch any future drift between what the app writes and what Restore accepts. Today the invariants hold: the app's own validation for date, kind, amount, category name and icon matches the Restore rules. |
| A4 | low | high | `src/ui/backup/useBackup.tsx:52` | If a share sheet is open while a Restore completes, a late-resolving share would call `markBackedUp(oldExportedAt)` and overwrite the restored `lastBackupAt`. This needs two overlapping actions and is practically unreachable on iOS. |
| A5 | low | high | `src/domain/csv.ts:34` | CSV formula injection: a note beginning with `=`, `+`, `-` or `@` is not neutralised. The worker documented this and chose not to alter data. This is an own-data export, so the risk is low. |
| A6 | low | medium | `src/domain/backup.ts` (`parseBackup`) | Restore does not enforce Category-name uniqueness per kind (a Task 5 rule), and icons are not checked against the pick-set. A hand-edited file could introduce duplicates. Not in the spec's validation list. |
| A7 | low | medium | `src/ui/backup/BackupReminder.tsx:15` | `now` is read at render, so a banner that becomes due at midnight appears only on the next render or tab switch. It also shows right after Restoring an old file (the worker noted this and it is correct per the rule). |
| A8 | low | medium | `useBackup.tsx` | "Shared" is not "saved": share to LINE or Mail also resolves and sets `lastBackupAt`. This is spec-compliant (set on resolve). The README tells the owner to choose Save to Files. |
| A9 | low | medium | `README.md` | The README says `<วันที่>` inside prose. Non-ASCII tag names are not valid HTML tags, so this should render literally, but it is unchecked on GitHub. Cosmetic only. |

The snapshot-staleness window (the worker's concern 3) is a few milliseconds after a commit. I judge it negligible: Settings and the banner remount or re-query on every data change, and the buttons are disabled until the first snapshot loads.

## Cannot verify from the diff or in this environment

- Real iOS behaviour: share sheet from the Backup button, `share()` resolving after Save to Files, the text/plain retry (the device accepted json, so this was never exercised), the `<a download>` preview, and whether the "บันทึกไฟล์สำเร็จหรือไม่?" prompt state survives the preview. Chromium `userActivation` is a close proxy, not iOS transient activation. Task 7 owns this.
- IndexedDB rollback on iOS WebKit (tests use `fake-indexeddb` and Chromium; the IDB spec guarantees abort atomicity).
- CSV opening in Excel or Numbers with Thai text intact (BOM bytes are verified, not the apps).
- The File picker after a Backup file is created on the device (Task 7).

## Risky spots for Tier 2

- `src/ui/backup/fileDelivery.ts` (`deliverFile`): must stay synchronous. Any future `await` before `share()` breaks iOS. The existing sync-share tests guard this.
- `src/db/backup.ts` (`restoreBackup`): never put a non-Dexie `await` (fetch, timers) inside the transaction, since it would auto-commit early.
- `src/domain/backup.ts` (`parseBackup`): the only gate between a user file and IndexedDB. Any new field added to the schema must also be added to `readEntry`, `readCategory` or `readMeta`, because unknown fields are dropped. That includes a missed field in `createBackup`.
