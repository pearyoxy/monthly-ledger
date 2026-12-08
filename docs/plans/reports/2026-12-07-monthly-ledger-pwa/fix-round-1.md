# Fix round 1 — combined fixes

Branch `worktree-agent-aaaee1936d95b42bf`. Only the six requested fixes were made.

## Deviation: branch base

The dispatch said all six tasks were merged on this branch. The branch was at `b6f9da7` (Task 5 only); Task 6 and the reviews were on `main` at `5b806ff`. I ran `git merge --ff-only main` (no new commit, `main` untouched) so the Task 6 code (`backup.ts`, `csv.ts`) was present. `whole-branch-review.md` and `security-review.md` exist only as untracked files in the main checkout; I read them from there and did not copy them.

## What changed

1. **Flaky e2e.** `e2e/categories.spec.ts` "add, rename and reorder": after tapping บันทึก for the rename, the test now waits for the renamed row (`ขายของออนไลน์ แก้ไข`) to be visible before `page.reload()`. Before: 6/20 failures with `--repeat-each=20`. After: 20/20, then 30/30 on the final build.
2. **F1.** `EntryForm.tsx`: `tooLarge` is now `จำนวนเงินมากเกินไป`. The `format` error keeps the thousands-separator text. Tests in `EntriesScreen.test.tsx`: `99999999999999999` gives the new text (red before), and `1.234.5` still gives the thousands-separator text.
3. **Empty Categories.** `parseBackup` rejects `categories: []` as `invalid` (existing Thai message "ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง"). Tests in `backup.test.ts` and in `DataSection.test.tsx` (data deep-equal before and after). I changed two existing tests that asserted the old behaviour: "empty entries and categories" is now "empty entries (with Categories)", and the db-level "restoring an empty Backup" now restores a Backup with no Entries and 2 Categories.
4. **W1.** New hook `src/ui/useCurrentMonth.ts` (`[month, setMonth]`). On `visibilitychange` to visible, and on window `focus`, if `currentMonth()` (local parts) differs from the last-seen current Month, the reference is updated, and the shown Month moves only if it equals the old reference. Used by `EntriesScreen` and `SummaryScreen`. Tests with fake timers (Date): hook (8), Entries (3), Summary (2).
   - The Entry form default date was already `todayLocal()` at the ＋ tap (`openNew`), not at mount. I changed no code there and added a test (mount on 2026-12-31 23:50, tap ＋ at 2027-01-01 00:10, saved date is `2027-01-01`).
   - Red-before check: the Entries and Summary "moves to the new current Month" tests failed before the hook was wired in. The hook test file and the default-date test were written together with, not before, their code; the default-date test passes without a code change by design.
5. **S1.**
   - `parseBackup(text, now = Date.now())`: `exportedAt` and `meta.firstUseAt` must be safe non-negative integers that form a valid `Date` and are at most now + 1 day. `meta.lastBackupAt`, if present, gets the same check (it is still not kept, because a Backup meta holds only `firstUseAt` and `lastCurrency`). Tests: `MAX_SAFE_INTEGER`, `8.64e15`, `8.64e15 + 1`, `1e15`, now + 1 day + 1 ms are rejected, and now + 1 day is accepted. UI test: a crafted `exportedAt` shows the Thai alert and leaves the data unchanged.
   - `src/ui/ErrorBoundary.tsx` wraps `<App />` in `src/main.tsx` (small `.error-screen` rule in `index.css`). Tests render a throwing child and check the message, the button, and the reload callback. The wiring in `main.tsx` is not unit-tested; the build compiles it.
   - To keep the existing fixtures (dated 2027) valid, `backup.test.ts` pins `Date` with fake timers, and `db/backup.test.ts` passes an explicit `now`.
6. **S2.** `csv.ts`: `category` and `note` cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading `'`, then RFC 4180 quoting. `date`, `kind`, `amount` and `currency` are untouched. Tests: each trigger character as a Thai note and as a Category name, prefix-before-quoting, no change for non-leading triggers, and unchanged other columns.

## New Thai copy (for owner review)

- `จำนวนเงินมากเกินไป` — the Entry form error when the amount is too large.
- `เกิดข้อผิดพลาด — ลองปิดแล้วเปิดแอปใหม่` — the error boundary message.
- `โหลดใหม่` — the error boundary button.

The empty-Categories and bad-timestamp rejections reuse the existing invalid-file message.

## Verification

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | tsc and vite build OK, precache 15 entries |
| `npm test` | 0 | 30 files, 355 passed, 7 skipped (TZ-guarded), plus both TZ passes (175 passed each) |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon, both green |
| `npm run e2e` (build, then the full suite) | 0 | 12/12 passed |
| `npx playwright test e2e/categories.spec.ts -g "add, rename and reorder" --repeat-each=20`, before the fix | 1 | 6 failed, 14 passed |
| Same, after the fix | 0 | 20/20 passed |
| Same with `--repeat-each=30`, on the final build | 0 | 30/30 passed |
| `npm run check:urls` | 0 | |
| `npm run check:precache` | 0 | |

## Reviewer's first focus

- `src/ui/useCurrentMonth.ts`: the reference semantics (what happens when the owner navigated away across a Month change).
- `parseBackup`'s new `now` parameter and the existing tests that now depend on pinned time.
- The error boundary is only wired in `main.tsx`.
