# Whole-branch review — Monthly Ledger PWA v1

- Range: `3d57cd4..HEAD` (HEAD `1d3703e`, 31 commits, whole app), branch `main`
- Reviewer: tier-1 whole-branch (read-only for source)
- Date: 2026-12-08

## Verdict: PASS (0 blocking, 9 advisory)

No Global Constraint is honoured in one screen and broken in another. The only red command is `npm run e2e`, and its single failure is the known Task 5 flake ("add, rename and reorder"). The fix for it is already queued (ledger ruling), so per the dispatch it does not block.

## Verification evidence

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | clean install |
| `npm run build` | 0 | `tsc -b && vite build`; 79 modules; one JS bundle and one CSS bundle |
| `npm run check:precache` | 0 | 10 dist files (excluding sw.js) and 10 precache entries; index.html, all JS and all CSS precached |
| `npm run check:urls` | 0 | Only allow-listed literals: React error link, W3C namespaces, Dexie error links, Workbox warn link |
| `npm test` | 0 | vitest 28 files passed / 1 skipped; 315 passed / 7 skipped (TZ-guarded); then test:tz 2 × 155 passed / 3 skipped |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon: 11 files, 155 passed / 3 skipped each |
| `npm run e2e` | 1 | 11 passed, 1 failed: `e2e/categories.spec.ts:34` "add, rename and reorder persist across a reload" (known flake) |
| `npx playwright test e2e/categories.spec.ts -g "add, rename and reorder" --repeat-each=8` | 1 | 4 passed / 4 failed. Same failure every time: after `page.reload()` the row reads "🎁 ขายของ" instead of "ขายของออนไลน์". The reorder persisted; the rename did not. |

The flake excerpt (`e2e/categories.spec.ts:51`):
```
-   /ขายของออนไลน์/,
+   "🎁 ขายของ แก้ไข",
```
The test reloads right after tapping บันทึก. It never waits for the editor to close, so the reload can abort the IndexedDB write before it commits. This is a race in the test, not a product defect. It matches the ledger's diagnosis.

Other checks run by hand:
- `dist/index.html`: icon, apple-touch-icon and manifest are rewritten to `/monthly-ledger/…`. `sw.js` contains no `importScripts`. The manifest has `start_url` and `scope` = `/monthly-ledger/`, `display: standalone`, Thai name and short_name.
- No `runtimeCaching` is configured, so data never goes to Cache Storage. `navigateFallback` is `/monthly-ledger/index.html`.
- Searched `src/` for `toISOString`, `toLocale*`, plain `'th-TH'` and `getUTC*`. Production code has none; the only Intl formatters use `th-TH-u-ca-gregory`.
- Searched for probe remnants (`ProbeSection`, `ทดสอบไฟล์`, `TODO`, `console.log`). Only explanatory comments mention "probe". `ProbeSection.tsx` is gone, and `SettingsScreen` composes StorageStatus, CategorySection and DataSection.
- Searched for English UI strings in non-test `.tsx` files. Every JSX text node and every aria-label, title and placeholder is Thai. The only Latin text is the ISO codes `EUR`/`THB` and the `0.00` placeholder, which Task 3 already flagged as F6.

## Cross-task consistency (checked, no defect)

- **Money format:** one formatter, `formatMoney` (`src/domain/money.ts`). It is used by the Entries totals and rows, the Summary figures, the donut total, the legend and the bar-chart max/titles. Negative values render as `-€…`. CSV correctly uses a plain decimal instead.
- **ค.ศ. years and local dates:** every date shown on screen goes through `dates.ts` (`monthLabel`, `formatDateGregorian`, `dayHeading`) or `monthShortLabel`, all with `th-TH-u-ca-gregory`. That covers the Settings "สำรองล่าสุด" line, the Restore confirmation date and the bar-chart years (taken from the `YYYY-MM` string). Backup and CSV file names use `todayLocal`.
- **Currencies never mixed:** Entries uses `totalsByCurrency`. Summary uses `totalsForCurrency`, `expenseBreakdown` and `monthSeries`, each with a single currency. The donut total and the bar max are computed over a single currency. CSV writes one row per Entry. I found no cross-currency sum anywhere.
- **Hidden Categories:**
  - Entries list: `byId` covers all Categories, so the hidden icon and name still show.
  - Entry form: `categoriesForForm` excludes hidden Categories unless one is already selected.
  - Summary: `expenseBreakdown` includes hidden Categories.
  - Category management: hidden ones sit in a collapsed list with แสดงอีกครั้ง, and the name-uniqueness check counts them as taken.
  - Backup: the `hidden` boolean is validated and round-trips.
  - CSV: names are resolved from all Categories.
  - Consistent everywhere.
- **Meta fields:**
  - `lastCurrency`: written by add and update Entry; read by the Entry form and as the Summary default; exported; restored from the file.
  - `lastBackupAt`: written only by `markBackedUp`, after share resolves or the owner answers ใช่, and by Restore (set to `exportedAt`).
  - `firstUseAt`: set once by seeding; restored from the file.
  - `persisted`: written only by `initPersistence`; Restore keeps the current value.
  - `id` and `persistRequested`: excluded from the Backup and kept on Restore.
  - All match the Global Constraints and the Task 6 brief.
- **Reactivity after Restore:** every screen reads through `useLiveQuery` (Entries, Summary, CategorySection, DataSection, SettingsScreen/StorageStatus, BackupReminder). Only the Settings sections are mounted while a Restore runs, and they live-update. Entries and Summary remount on the next tab switch. The e2e test covers Restore followed by the Entries tab without a reload.
- **Service worker:** `registerType: 'prompt'`, `injectRegister: false`, no `skipWaiting`. `registration.update()` runs on register and on `visibilitychange` → visible. The Thai prompt reloads only when tapped. The precache includes everything Task 6 added (it is all in the single bundle).
- **Tap targets and safe area:** every interactive class has `min-height` (and, where relevant, `min-width`) of at least 44px, including the Data section `.btn` and `.file-btn`. Playwright measures this on the Entries, Category and Summary screens. Safe-area insets are applied to `.app` (top), `.screen` (left/right), the tab bar (bottom), the FAB, and the sheet header/body.

## Findings

| # | Severity | Confidence | Class | Location | Finding |
|---|---|---|---|---|---|
| W1 | low-medium | medium | advisory | `src/ui/entries/EntriesScreen.tsx:43`, `src/ui/summary/SummaryScreen.tsx:18` | The current Month is computed once, when the component mounts. If iOS resumes the app from the background across a month boundary, the Entries tab still shows the old Month until the owner switches tabs or reloads. The obvious case is opening the app on 2026-12-31 and resuming it on 2027-01-01, the go-live day. The new-Entry date is still correct (`todayLocal()` runs on each tap). But with the ruling "no auto-navigate", the first Entry of 2027 would seem to vanish from the visible list. Suggest: on `visibilitychange` → visible, if `month` equals the Month that was current at the last check, move to `currentMonth()`. Same class as Task 6 A7 (reminder `now`). |
| W2 | low | high | advisory | `e2e/offline.spec.ts` | Coverage gap for the Acceptance Criterion "airplane mode → records an Entry, and shows the Summary". The offline e2e test only checks the tab bar, the Settings ข้อมูล heading and that the database exists. Nothing automated records an Entry or opens Summary while offline. The architecture makes this low risk (no network dependency, single bundle precached), and Task 7 checks it on the device. Adding two steps to the offline spec would close the gap. |
| W3 | low | high | advisory | `README.md:61,63` | The developer section is out of date. `npm run e2e` is described as "เปิดหน้า, ปิดเน็ต, รีโหลด", but it now runs 12 tests across Entries, Summary, Categories, Backup and offline. `npm test` also runs the two TZ suites. The owner-facing sections (install, Backup, Restore, CSV) are accurate against the code. |
| W4 | low | high | advisory | `src/domain/csv.ts:25` vs `src/domain/money.ts:49`; `EntriesScreen.tsx:181,184` vs `src/domain/summary.ts:6`; `csv.ts:40`; `src/domain/summary.ts:101` | Small helpers are duplicated; none have diverged yet. (a) `formatCsvAmount` is identical to `formatAmountInput`. (b) The missing-Category fallback ("ไม่พบหมวดหมู่"/"❔") is inlined in EntriesScreen instead of reusing `MISSING_CATEGORY`; CSV uses `''` for the same case. (c) `monthShortLabel` repeats the `th-TH-u-ca-gregory` literal rather than sharing the constant in `dates.ts`, and `monthSeries` uses `date.slice(0,7)` rather than `monthOf`. (d) The currency and kind enums are declared in 4 places (`totals.ts`, `EntryForm.tsx`, `backup.ts`, `CategorySection.tsx`). Today the validation guarantees the Category exists, so the fallbacks are unreachable. This is a drift risk only. |
| W5 | low | medium | advisory | `src/domain/backup.ts` (`readCategory`) + `src/db/categories.ts` (`updateCategory`) + `CategoryEditor.tsx` | This is an integration consequence of Task 6 A6. `parseBackup` accepts any non-empty icon, but `updateCategory` rejects icons outside the 30-emoji set. So a Category restored with a foreign icon cannot be renamed: the editor resubmits the current icon and shows "เลือกไอคอน", and no icon button appears selected. The owner can recover by choosing a new icon. Only a hand-edited file can trigger this. |
| W6 | low | low | advisory | `src/App.tsx:27` | Tab changes assign `location.hash`, which pushes a history entry. iOS standalone web apps can support the edge swipe-back gesture. If they do, a right swipe from the left edge on Entries or Summary (meaning "previous Month") could instead go back to the previous tab. Using `history.replaceState` for tab switches would avoid this. I did not verify the behaviour on a device. |
| W7 | info | medium | advisory | `src/ui/settings/DataSection.tsx` (`CSV_MIME = 'text/csv'`) | The CSV is shared as `text/csv` first. The device probe only confirmed `canShare` for `application/json` and `text/plain`. If iOS refuses `text/csv`, the existing fallback to `text/plain` (keeping the `.csv` name) handles it. Confirm in the Task 7 walkthrough ("CSV in Numbers/Excel"). |
| W8 | info | high | advisory | `e2e/categories.spec.ts:44-51` | Known flake reproduced: 1/12 in the full run, then 4/8 in isolation. Cause: `page.reload()` runs straight after tapping บันทึก. Fix: await the editor closing, or the renamed row, before reloading. The queued fix dispatch covers it. The final suite stays red until it lands. |
| W9 | info | medium | advisory | e2e run environment | During my run, Playwright's stack trace pointed to `.claude/worktrees/agent-ae5e25a49b598f8b0/e2e/categories.spec.ts`. That worktree existed briefly; it is now empty and does not appear in `git worktree list`. The test list itself shows `e2e/…` from `main`, and `testDir` is `./e2e`, so this is probably Playwright's transform cache sharing identical file contents. I could not confirm that. When the final gate re-runs e2e, it should run with no concurrent worktree runs (port 4173 is `strictPort`, and `reuseExistingServer: false`). |

Items the ledger already rules on or that earlier reviews already advised are not re-flagged. They remain open:
- Task 3 F1 (`tooLarge` message), F2, F5, F6
- Task 4 A1 and A6
- Task 5 A2 to A5
- Task 6 A2 (empty `categories`), A4, A5, A7

None became worse when the tasks were combined.

## Acceptance Criteria coverage (whole plan)

| Criterion | Delivered by | Evidence here |
|---|---|---|
| Installs and opens full-screen with icon and Thai name | Task 1 + Task 2 probe | manifest and index.html checked; device result recorded in the plan |
| Safari-tab Thai notice | `StandaloneBanner` | unit test; code read |
| Airplane mode: opens, records an Entry, shows Summary | SW precache | offline e2e covers open + Settings only (W2); device check in Task 7 |
| 3-action Expense | Task 3 | e2e `entries.spec.ts:52` passes |
| Edit/delete, totals update | Task 3 | e2e `entries.spec.ts:94` passes |
| Current Month by default, per-Currency totals, prev/next | Task 3 | e2e passes; W1 covers the case where the app is resumed into a new month |
| Summary donut + 6-Month bars, no mixing | Task 4 | e2e `summary.spec.ts` passes |
| Thai text, ค.ศ., money format | all | consistency checks above |
| Default Categories; add/rename/re-icon/reorder/hide/delete | Task 1 + Task 5 | unit tests pass; e2e pass except the known flake |
| Backup to Files; Restore reproduces data | Task 6 | round-trip unit test + e2e pass; Files app check is Task 7 |
| Invalid Restore rejected, data untouched | Task 6 | unit tests + e2e pass |
| CSV opens with Thai intact | Task 6 | BOM + Thai checked byte-for-byte in e2e; Numbers/Excel check is Task 7 |
| Reminder after 30 days, gone after Backup | Task 6 | unit tests (29/30/31) + e2e pass |
| No runtime third-party requests | Task 1 | `check:urls` 0; offline e2e asserts no request leaves the app's origin |
| All tests pass; live by 2026-12-24 | — | e2e red only because of the flake (W8); the deploy is Task 7 |

No Acceptance Criterion lacks a delivering task.

## Cannot verify from the repo

- Real iOS behaviour:
  - keypad focus from the ＋ tap
  - `text/csv` share (W7)
  - swipe-back versus month swipe (W6)
  - update prompt after a real deploy
  - persistence across a month boundary while backgrounded (W1)
- The Thai wording of iOS menu items quoted in the banner and README.
- That the deployed Pages build equals this HEAD (Task 7).

## Risky spots for Tier 2

1. Go-live falls on a month boundary (2027-01-01) and the app keeps the old Month after being resumed (W1). It is cheap to fix in the same combined fix dispatch.
2. The final suite is not green until the Task 5 e2e race is fixed (W8).
3. Restore remains the main data-loss path. Integration looks correct: one transaction, the meta rule is honoured, and live queries refresh. The empty-categories file case (Task 6 A2) is already queued for the fix dispatch.
