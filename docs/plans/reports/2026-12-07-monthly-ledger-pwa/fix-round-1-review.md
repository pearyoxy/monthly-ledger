# Fix round 1 review (scoped)

Range: 5b806ff..db73ff4 (worktree branch worktree-agent-aaaee1936d95b42bf). Reviewed the fix diff only.

## Verdict: PASS

Blocking findings: none. Advisory: 5.

## Per-fix check

1. Flaky e2e (e2e/categories.spec.ts:48): PASS. The test now waits for the renamed row to be visible before `page.reload()`. The Categories list comes from `useLiveQuery` (CategorySection.tsx:17), so the row shows only after the Dexie commit. This waits on persisted state and is not a longer timeout. `--repeat-each=20` ran 20/20 passed.
2. tooLarge message (EntryForm.tsx:13): PASS. The new text is `จำนวนเงินมากเกินไป`, and `format` keeps the thousands-separator text. Both are pinned by tests that compare exact text.
3. Empty Categories (backup.ts:~194): PASS. `categories.length === 0` is rejected as `invalid`, so it gets the existing Thai message "data untouched", and the DataSection test checks data is unchanged. The two changed tests differ only in carrying Categories now. The first one only dropped `f.categories = []`. The second restores 2 existing Categories and asserts they match. Nothing else about them changed.
4. W1 useCurrentMonth (src/ui/useCurrentMonth.ts): PASS.
   - It uses local date parts only (`currentMonth()`), with no `toISOString`.
   - It listens on `visibilitychange` (visible only) and on window `focus`, and removes both on unmount.
   - The effect has `[]` deps and uses a functional `setMonth`, so there is no render loop.
   - The reference ref advances on every detected change. A tab the owner navigated away from is left alone, and the next change is judged against the new reference.
   - Both EntriesScreen and SummaryScreen use the hook.
   - Hook tests cover resume, focus, hidden then visible, navigated-away, re-reference, same-Month, and unmount. The Entries and Summary tests cover both the move and no-move cases.
   - `visibilityState` overrides are deleted in `afterEach`, and fake timers are restored.
5. S1 timestamps (backup.ts:94-101, readMeta): PASS.
   - `isShownTimestamp` requires a safe non-negative integer that forms a valid Date and is at most now + 1 day.
   - It is applied to `exportedAt`, `meta.firstUseAt`, and `meta.lastBackupAt` when present.
   - Tests use `toFake: ['Date']` and `useRealTimers` in `afterEach`, so nothing leaks. The db test passes an explicit `now`.
   - The boundary is pinned on both sides (now + 1 day accepted, +1 ms rejected).
   - ErrorBoundary (ErrorBoundary.tsx, main.tsx:16-18): by reading, it wraps `<App/>` inside `StrictMode` and shows a Thai message with a `role=alert` and a reload button. The component has unit tests. The main.tsx wiring is read-only verified and compiles.
6. S2 CSV (csv.ts:~42-58): PASS. `textCell` applies only to category and note, with regex `^[=+\-@\t\r]`. The prefix comes before `cell()` quoting, and a test pins `"'=SUM(A1,A2)"`. date, kind, amount and currency go through `cell()` only. The BOM is unchanged (`BOM + ...`). Tests cover all six triggers for both columns.

Scope: the diff touches only the six fixes, their tests, `index.css` (the `.error-screen` rule) and the report. No unrelated edits.

## Verification (run by reviewer, fresh)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | |
| `npm run build` | 0 | |
| `npm test` | 0 | all green, including both TZ passes (175 passed, 3 skipped in each) |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon green |
| `npm run e2e` | 0 | 12/12 passed |
| `npx playwright test e2e/categories.spec.ts -g "add, rename and reorder" --repeat-each=20` | 0 | 20/20 passed |

## Advisory findings (non-blocking)

- A1 (low severity, medium confidence): `useCurrentMonth` acts only on resume or focus events. A tab left visible and focused across midnight does not advance until the next event. This is the documented design and matches the brief.
- A2 (low, high): in `isShownTimestamp`, `Number.isNaN(new Date(v).getTime())` is unreachable after the `<= now + DAY_MS` check. It is harmless defence in depth.
- A3 (low, medium): `parseBackup` now depends on `Date.now()` by default. A Backup from a phone with a clock more than a day ahead is rejected with the generic "corrupt" message. This is acceptable per the brief, but the message does not tell the owner why.
- A4 (low, medium): the CSV guard prefixes any note starting with `-` or `+`, for example "-50 ค่าอาหาร". This is intended. It means a CSV round trip shows a literal `'` in spreadsheets that already show text.
- A5 (low, medium): ErrorBoundary has no reset or retry path other than reload, and it does not catch errors thrown outside render (async handlers). This is out of scope for a top-level net.

## Cannot verify from diff

- The main.tsx ErrorBoundary wiring has no automated test, and the brief says to judge by reading. I did not force a render error in a real browser.
- The `.error-screen` layout was not checked on a real device.

## Risky spots

- `parseBackup` default `now` (clock-dependent behaviour).
- The `useCurrentMonth` reference semantics, which hold up under all the cases covered by the tests.
