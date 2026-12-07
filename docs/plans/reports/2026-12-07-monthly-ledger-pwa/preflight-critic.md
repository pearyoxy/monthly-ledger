# Pre-flight critique: Monthly Ledger PWA v1 plan

Plan: `docs/plans/2026-12-07-monthly-ledger-pwa.md`. Also read: GLOSSARY.md, ADR-0001, ADR-0002, `docs/research/2026-12-07-ios-pwa-local-storage.md`.
Assumption tested: each worker sees only its own task section plus Global Constraints.

**Overall: FAIL (fixable).** Every Acceptance Criterion maps to a task. But 4 BLOCKING gaps would make workers invent decisions on the riskiest paths: Backup mechanism, amount entry on iOS, and meta/reminder semantics. Most likely result: AC4, AC10 and AC13 fail on the device in Task 7, too close to 2026-12-24. 4 BLOCKING, 15 ADVISORY.

## 1. Acceptance Criteria coverage

| # | Criterion | Delivered by | Verdict | Evidence / gap |
|---|---|---|---|---|
| 1 | Installs, full-screen, own icon + Thai name | T1 manifest, T2 install check | Met (plan) | Icon design and how to generate it are not specified (A4) |
| 2 | Safari tab shows Thai notice | T1 | Partially | The detection method is not specified. Research §Implications says `display-mode: standalone` on iOS is unconfirmed. It is also not specified whether the notice blocks the UI (A7) |
| 3 | Airplane mode: opens, records, Summary | T1 SW, T7 walkthrough | Met (plan) | T1 offline check cannot be run by a subagent as written (A6) |
| 4 | Expense in 3 actions | T3 | At risk | iOS keyboard focus and keypad occlusion are not addressed (B3). Comma-decimal keypad may make input impossible (B2) |
| 5 | Edit/delete; totals update | T3 | Met | T3 component test |
| 6 | Current Month default, per-Currency totals, prev/next | T3 | Partially | T3 never says "current Month by default". The empty-Month state is not specified (A15) |
| 7 | Summary donut + 6-Month bars per Currency, never mixed | T4 | Met | Default Summary currency is not specified (A15) |
| 8 | Thai text, ค.ศ., `€1,234.56`/`฿1,234.56` | Global Constraints | Partially | `th-TH` Intl defaults to the Buddhist calendar. The native date input can show พ.ศ. No task tests either (A8). The negative-amount format is not specified (A15) |
| 9 | Default Categories; add/rename/re-icon/reorder/hide/delete | T1 seed, T5 | Partially | Category icons and the "fixed icon set" are never defined (A3). T5 checklist tests only hide/delete/uniqueness (A13) |
| 10 | Backup to Files; Restore reproduces exactly | T2 probe, T6 | At risk | The T6 worker cannot see the probe results (B1). Restore of `meta` is not defined (B4). JSON may fail `canShare` (A10) |
| 11 | Invalid Restore rejected, data untouched | T6 | Met | Validation rules are not specified (A11) |
| 12 | CSV opens in Excel/Numbers, Thai intact | T6 | Met | BOM + escaping tests listed |
| 13 | Reminder after 30 days, gone after Backup | T6 | At risk | No task sets `firstUseAt`. Restore's effect on `lastBackupAt` is not defined (B4) |
| 14 | No runtime network requests (dev tools) | Global Constraints only | Not met | No task checklist or T7 walkthrough step verifies this (A9) |
| 15 | Tests pass; live by 2026-12-24 | T2, T7 | Met (plan) | Schedule/budget risk (A14) |

## 2. BLOCKING findings

**B1. Task 6 cannot see the device probe results.**
- Task 6 says "using the mechanism that worked in the Task 2 probe". Task 2 records those results under "## Device probe results", which is outside Task 6's section.
- The worker will default to the hard-coded "share first, `<a download>` fallback" even if the probe showed otherwise, for example `canShare` false for JSON.
- Fix: add a Task 2 step: "Rewrite Task 6's mechanism sentence with the concrete result, e.g. share as `application/json` / as `text/plain` named `.json` / `<a download>` only, and note the file-picker behaviour after backgrounding." Alternatively, state in the Directive that the dispatch for Task 6 must include the Device probe results section.

**B2. Amount parsing may reject the comma decimal separator.**
- Task 3 allows `"12,50"` to be "handled or rejected consistently".
- With `inputmode="decimal"`, iOS shows the region's decimal key. On a comma-decimal region (likely for a EUR user), the keypad has only `,`. Rejection would make amounts with decimals impossible to type.
- Fix: replace with "accept both `.` and `,` as the decimal separator. Reject thousands separators, more than 2 decimals, and values ≤ 0." Add a test.

**B3. The 3-action Expense criterion (AC4) is not designed for iOS.**
- iOS opens the keyboard only if `focus()` runs synchronously inside the user's tap. React `autoFocus`/`useEffect` focus after the form mounts usually does not open it. The owner must then tap the amount field first, which adds an action.
- With the decimal keypad open on 390×844, the Category grid may sit behind the keyboard, forcing a dismiss tap.
- The plan also does not say whether the ＋ tap counts.
- T3's checklist item cannot be verified in jsdom.
- Fix: add to Task 3:
  - "Counting starts after ＋."
  - "The amount input is focused synchronously in the ＋ tap handler (input already mounted, e.g. sheet rendered hidden)."
  - "The Category grid sits above the amount field, or stays visible with the keyboard open at 390×844; tapping a Category does not need the keyboard dismissed."
  - Add "3-action entry on device" to the Task 7 walkthrough.

**B4. `meta` semantics are undefined: `firstUseAt`, the persist result, and Restore of meta.**
- No task sets `firstUseAt` (seed at first launch? first Entry?). The reminder rule and its 29/30/31-day tests depend on it.
- Global Constraints say "store the result" of `persist()`, but `meta` has no field for it.
- Task 6 restores `meta` "replacing all data", but does not say what happens to `lastBackupAt`, `firstUseAt` or the persist flag.
- Task 6's round-trip test ("deep-equal to original") is ambiguous: the original's `lastBackupAt` changes when the Backup is made, so meta can never deep-equal.
- Fix: add to Global Constraints / data model:
  - `firstUseAt` is set by Task 1 seeding on first launch.
  - Add `meta.persisted: boolean`, re-checked via `persisted()` on each standalone startup. It is not taken from a Backup.
  - On Restore, take `lastCurrency`/`firstUseAt` from the file and set `lastBackupAt = file.exportedAt`.
  - Round-trip deep-equal covers `entries` + `categories` (including ids) plus those meta rules.

## 3. ADVISORY findings

**A1. Assurance mislabels the high-gated task.** It says "Task 5 is gated as high" for Backup/Restore. Backup is Task 6, and the Directive correctly gives Task 6 `mew-worker-heavy` plus a whole-branch review. Fix: change it to "Task 6".

**A2. Parallel merge conflicts in Tasks 4/5/6.**
- Tasks 5 and 6 both edit the Settings screen that Task 1 created. Task 6 also deletes Task 1's probe section from it.
- Tasks 5 and 6 likely both append to the same `src/db` repository file. Task 4 edits `App.tsx` routing.
- Fix: Task 1 creates `src/ui/settings/` with one file per section (`StorageStatus`, `ProbeSection`, empty `CategorySection`, `DataSection`), and Settings just composes them. It also splits `src/db/` into `entries.ts`, `categories.ts` and `meta.ts`. Each of Tasks 4/5/6 lists the files it owns.
- Alternative: merge order 5 then 6, with Task 6 rebasing.

**A3. Category icons are undefined, and Task 1 seeds before Task 5 defines the "fixed icon set".**
- Fix: in Global Constraints, define icons as emoji.
- List one per default Category, e.g. อาหาร 🍜.
- List the fixed pick-set of about 30 emoji, which must contain all defaults.

**A4. The app icon is undefined.** Task 1 requires 180/192/512 PNGs but gives no design and no generation method. iOS also renders transparent `apple-touch-icon` areas as black. Fix: specify a simple design (e.g. a white glyph on a solid colour, no transparency) and a generator (e.g. `@vite-pwa/assets-generator` from one SVG).

**A5. Task 1 file list and README.**
- The Files list omits `.github/workflows/deploy.yml`, `README.md`, the Settings/probe/notice/update-prompt components, and `index.html` meta (`viewport-fit=cover` for safe-area, `apple-mobile-web-app-*`).
- The README must describe Backup/Restore, but that flow depends on the Task 2 probe and is built in Task 6.
- Fix: add the missing files. Move the README's Backup/Restore section to Task 6.

**A6. Task 1's offline check cannot be run as written.** "Reloads offline (verify with `vite preview` + service worker)" needs a browser. Fix: either have the worker run a Playwright script that loads the preview, goes offline and reloads, or move this check to Task 2 on the real device. Keep a build-output check in Task 1: the SW precache manifest lists `index.html` and all assets.

**A7. Standalone detection and notice behaviour are unspecified.**
- Fix: standalone = `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`.
- State whether the notice blocks the app or is a non-blocking banner. A blocking notice also blocks desktop-browser checks (A9).

**A8. Gregorian years.** `Intl.DateTimeFormat('th-TH')` renders พ.ศ. (2570). The native `<input type="date">` follows the phone's calendar setting. Fix:
- Require `th-TH-u-ca-gregory` (or hard-coded month names), with a unit test asserting "มกราคม 2027".
- Decide whether the native date picker is an accepted exception or the date is displayed via a custom label.
- Also add a currency-format test for both currencies.

**A9. AC14 (no network requests) has no verifying step.** Fix:
- Task 1 checklist: grep `dist/` for `http://`/`https://` other than the manifest/README, and confirm Workbox runtime is emitted locally (no CDN `importScripts`).
- Task 7 walkthrough: a desktop dev-tools Network check of the deployed URL (or Safari Web Inspector on the iPhone via a Mac).

**A10. Export details.**
- Research §4 says `application/json` may fail `canShare`, but Task 6 has no fallback such as `text/plain` with a `.json` name.
- `<a download>` gives no completion signal, so `lastBackupAt` would be set even if the owner cancels.
- Share must be called within transient activation, so build the Blob quickly or pre-build it.
- Fix: add the type fallback. Set `lastBackupAt` only on share success. For the download path, ask "บันทึกไฟล์สำเร็จหรือไม่?" before setting it.
- Give the CSV a file name, e.g. `monthly-ledger-YYYY-MM-DD.csv`.

**A11. Backup validation rules are unspecified.** Fix: list them.
- `kind`/`currency` enums; `amountMinor` a positive safe integer; `date` matches `^\d{4}-\d{2}-\d{2}$` and is a valid date.
- Every `categoryId` exists in `categories` with a matching `kind`; ids are unique.
- `schemaVersion === 1`; `app === "monthly-ledger"`.

**A12. Editing an Entry whose Category is hidden is unspecified.** The form excludes hidden Categories, so the Entry's current Category vanishes from the grid. Fix: the edit form also shows the Entry's own Category, even if it is hidden.

**A13. Task 5 checklist does not cover all of AC9, and Task 3's date test misses the real bug.**
- Task 5 has no tests for add, rename, re-icon, reorder or unhide. Fix: add a component test per operation.
- Task 3's "31 Jan 23:59" test is trivial with string dates. The real bug is `toISOString()` for "today", which is wrong between 00:00 and 07:00 in Asia/Bangkok. Fix: test `todayLocal()` with `TZ=Asia/Bangkok` and a Europe TZ.

**A14. Schedule, budget and deploy mechanics.**
- **Budget:** 5 workers + 5 code reviews + 1 whole-branch review + up to 10 fix rounds + this critic = 22. That uses the whole budget of 22 and leaves nothing for Task 7 defect dispatches. Fix: raise the budget to about 26, or cap fix rounds at 1 for Tasks 4 and 5.
- **Schedule:** there are no intermediate dates. Task 6 waits on owner availability for Task 2. Fix: Task 2 by 12-10, Tasks 4–6 merged by 12-17, Task 7 by 12-20, leaving a buffer to 12-24.
- **Deploy order:** Task 2 pushes before enabling Pages, so the first Actions run fails. The token has no Actions permission to re-run it. (Pages:write alone is sufficient to enable Pages, per GitHub's fine-grained PAT permissions table.) Fix: enable Pages (`build_type: workflow`) first, then push. Otherwise re-trigger with an empty commit.
- **SW update on iOS:** update pickup on a resumed iOS standalone app is unconfirmed (research §6, open item 5). Fix: Task 1 calls `registration.update()` on launch and on `visibilitychange`.

**A15. Small gaps and untestable items.**
- Unspecified behaviour:
  - The Entries tab opens on the current Month.
  - Empty-Month state on the Entries tab.
  - Default Summary currency: suggest `lastCurrency`.
  - Negative balance format: suggest `-€1,234.56`.
  - Ordering within a day: suggest `createdAt` descending.
- Untestable as phrased: Task 2's "token not … on any file on disk" and Task 4's "charts readable at 390 px". Restate as checks:
  - Token: `git log -p --all | grep github_pat_`, `git config --list`, `grep -r github_pat_ .`.
  - Charts: a 390 px screenshot reviewed in T7.
