# Task 3 report — Entries: add, edit, delete, month list

Branch `worktree-agent-a5854e8a742c7e236`. Status: DONE_WITH_CONCERNS (concerns at the end).

## Files

New
- Domain (pure, no React/Dexie): `src/domain/money.ts` (`parseAmount`, `formatMoney`, `formatAmountInput`), `src/domain/dates.ts` (`todayLocal`, `currentMonth`, `addMonths`, `monthRange`, `monthLabel`, `formatDateGregorian`, `dayHeading`, `isValidDateString`), `src/domain/totals.ts` (`totalsByCurrency`, `totalsForCurrency`, `CURRENCIES` — the reusable per-Currency totals for Task 4), `src/domain/entryDraft.ts` (`newDraft`, `draftFromEntry`, `categoriesForForm`, `validateDraft`, `groupEntriesByDay`)
- Domain tests: `src/domain/{money,dates,totals,entryDraft}.test.ts`, `src/domain/todayLocal.tz.test.ts`
- DB: `src/db/entries.ts` (extended: `listEntriesForMonth`, `addEntry`, `updateEntry`, `deleteEntry`; `countEntries` kept), `src/db/entries.test.ts`
- UI: `src/ui/entries/{EntriesScreen,EntryForm}.tsx`, `src/ui/entries/entries.css`, `src/ui/entries/EntriesScreen.test.tsx`, `src/ui/MonthNav.tsx` + `src/ui/monthNav.css` (shared with Task 4), `src/ui/swipe.ts` (+ `swipe.test.ts`, `useHorizontalSwipe` hook, shareable with Task 4)
- E2E: `e2e/entries.spec.ts`

Modified
- `package.json`: `test` = `vitest run && npm run test:tz`; new `test:tz`
- `src/ui/TabBar.test.tsx`: one assertion changed (the Task 1 placeholder heading "รายการ" no longer exists; now asserts the ＋ button of the Entries screen)

No edits to `src/ui/summary/`, `src/db/categories.ts`, `CategorySection`, `DataSection`, `src/domain/backup*`/`csv*`, `src/index.css` (Task 3 CSS is in its own files to avoid merge conflicts), `App.tsx`.

## Commands and exit codes (final tree)

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | `tsc -b` + vite build ok, SW generated |
| `npm test` | 0 | `vitest run`: 16 files passed, 1 skipped (TZ file, zone-specific cases skip without TZ), 116 tests passed, 7 skipped; then `test:tz` below |
| `TZ=Asia/Bangkok vitest run src/domain` (in `test:tz`) | 0 | 5 files, 54 passed, 3 skipped (the Lisbon block) |
| `TZ=Europe/Lisbon vitest run src/domain` (in `test:tz`) | 0 | 5 files, 54 passed, 3 skipped (the Bangkok block) |
| `npm run e2e` | 0 | build + Playwright: 5 passed (Task 1 offline spec + 4 new in `e2e/entries.spec.ts`) |
| `npm run check:precache` | 0 | `index.html`, all JS/CSS precached |
| `npm run check:urls` | 0 | no unrecognised URLs in `dist/` |

TDD: domain tests were written first and run red (5 files failed, modules missing), then implemented; UI tests run red (22 failed, no region found; swipe module missing) before the screen existed. The `src/db/entries.test.ts` file was written before `entries.ts` was extended but I did not run it red separately. Three UI tests then failed on first green attempt because of the test's own mistakes (typing after focus had moved to a button; asserting before the async save finished) and were fixed in the tests, not the code.

TZ proof: `todayLocal.tz.test.ts` contains an assertion that `Intl.DateTimeFormat().resolvedOptions().timeZone === process.env.TZ`, so the TZ runs cannot silently execute in another zone. The Bangkok block asserts `new Date(2027,0,1,0,30).toISOString()` is `2026-12-31...` while `todayLocal` returns `2027-01-01`, plus fixed UTC instants; the Lisbon block does the same at 00:30 on 2027-06-15 (UTC+1, `toISOString` gives 06-14). The whole `src/domain` dir runs under both zones.

## Checkbox to evidence

- [x] Recording an Expense takes, after ＋: amount, Category, Save; no other field required; amount focused synchronously in the ＋ handler
  - `EntriesScreen.test.tsx` "records an Expense with 3 actions after ＋" (keyboard `12.5`, click Category, click Save; stored defaults Expense/EUR/today, no note).
  - "focuses the amount input synchronously inside the ＋ click handler": a `document` click listener (runs after React's handler, before RTL's `act` flushes any state) records `document.activeElement === amount`; asserted true.
  - `e2e/entries.spec.ts` (real Chromium, CSS applied): amount is focused right after clicking ＋ with the sheet previously `inert`; the same 3 actions, entry persists across reload.
- [x] Unit tests: parsing, formatting, Month label, `todayLocal()` in both zones, per-Currency totals
  - parsing: `money.test.ts` (`"12.5"`→1250, `"12,50"`→1250, `"1,234.50"` rejected, `"1.234,50"` rejected, `12.345`/`12,345`/`1,234` rejected as decimals, `0`/`0.00`/`-5` rejected, empty/garbage/`1e3`/`+5` rejected, unsafe-integer rejected)
  - formatting: `€1,234.56`, `฿1,234.56`, `-€5.00`, `€0.00`, `€1,234,567.89`
  - Month label "มกราคม 2027" and not 2570: `dates.test.ts`
  - `todayLocal()`: `dates.test.ts` + `todayLocal.tz.test.ts` under both zones (above)
  - totals never mixed: `totals.test.ts` (EUR and THB kept as separate objects, Currency with no Entries omitted); UI test asserts the EUR group text contains no `฿` and the THB group no `€`
- [x] Component test: add appears under the right day; edit amount updates totals; delete removes
  - add: heading "วันศุกร์ 15 มกราคม", row `-€12.50`, totals `-€12.50`; edit: amount `12.50`→`20` updates totals to `-€20.00`; delete: cancel keeps, confirm removes, empty-Month text and totals card gone. All in `EntriesScreen.test.tsx`.
- [x] Currency default follows the last saved Entry; EUR on first ever Entry
  - `EntriesScreen.test.tsx` "defaults..." (EUR pressed, Expense pressed, date today) and "Currency default follows the last saved Entry" (save a THB Entry, reopen: THB pressed); `entries.test.ts` asserts `meta.lastCurrency` after add/update; e2e checks THB default after saving a THB Entry.

Other spec items:
- Month header ‹ › and swipe: tests "navigates ... with the arrows" and "... horizontal swipe" (left = next, right = previous, tiny/vertical ignored); `swipe.test.ts` for the thresholds.
- Totals card per Currency with Entries only (both when both): "totals card: per Currency ..." and "only lists Currencies that have Entries".
- Day grouping, newest day first, newest `createdAt` first within a day: `entryDraft.test.ts` and the screen test with createdAt 10/20/30.
- Signed amounts with icon, name, note: screen test (`-฿1,234.56`, `+€5,000.00`).
- Empty Month text + hint: `ยังไม่มีรายการในเดือนนี้` and `แตะ ＋ เพื่อเพิ่มรายการ` (unit and e2e).
- Hidden Categories excluded for new Entries; shown+selected when editing an Entry that uses one; saving keeps it: `categoriesForForm` unit tests + two screen tests.
- Kind toggle clears the Category selection and swaps the grid (11 expense, 3 income).
- Date: any date, displayed in ค.ศ. next to the native picker ("15 มกราคม 2027", "3 พฤศจิกายน 2026" after changing it); Month label never uses `toISOString`.
- `inputmode="decimal"`: asserted in unit and e2e. Comma decimal `7,5` saved as 750.
- Tap targets ≥ 44 px: e2e measures ＋, both arrows, Save, close, kind/currency toggles, a Category button, amount and date inputs (all ≥ 44 high and wide). Entry rows are 56 px min height, tab bar unchanged.
- iOS keypad layout: e2e shrinks the viewport to 390×508 (844 minus a conservative 336 px keypad) after tapping ＋ and asserts Save, amount input, first and last Category button are fully inside the viewport, the Category grid is above the amount input, and the amount is still focused. Screenshot checked by eye at that size (all 11 Categories, amount row and date row visible).
- Safe areas: the sheet header pads with `env(safe-area-inset-top)`, the sheet body with the bottom/left/right insets, the ＋ button is offset by `env(safe-area-inset-bottom)`; the screen already pads sides via Task 1 CSS.
- Offline: no network use added; precache and URL checks pass; existing offline e2e passes.

## Thai copy I introduced (spec gives none; needs owner review)

- Kind toggle: `รายจ่าย`, `รายรับ`; group labels `ประเภท`, `หมวดหมู่`, `สกุลเงิน`
- Fields: `จำนวนเงิน`, `วันที่`, `หมายเหตุ (ไม่บังคับ)`; buttons `บันทึก`, `ปิด` (aria), `ลบรายการ`, `ลบ`, `ยกเลิก`
- Sheet titles: `รายการใหม่`, `แก้ไขรายการ`; delete confirmation: `ลบรายการนี้ใช่หรือไม่?`
- Totals card: `รายรับ`, `รายจ่าย`, `คงเหลือ`; region labels `สรุปเดือน`, `รายการของเดือน` (screen reader only)
- Hint under the empty-Month text: `แตะ ＋ เพื่อเพิ่มรายการ` (spec only says "a hint to tap ＋")
- Month arrows aria-labels `เดือนก่อนหน้า`, `เดือนถัดไป`; ＋ aria-label `เพิ่มรายการ`
- Errors: `ใส่จำนวนเงิน`, `จำนวนเงินต้องมากกว่า 0`, `ทศนิยมไม่เกิน 2 ตำแหน่ง`, `จำนวนเงินไม่ถูกต้อง ไม่ต้องใส่ตัวคั่นหลักพัน`, `เลือกหมวดหมู่`, `วันที่ไม่ถูกต้อง`, `บันทึกไม่สำเร็จ ลองอีกครั้ง`
- Fallback when an Entry's Category row is missing: `ไม่พบหมวดหมู่` (icon ❔)

## Decisions not stated by the spec

1. **Money input leniency**: `12.` and `.5` are accepted (12.00 / 0.50); whitespace is trimmed; `1,234` is rejected as "more than 2 decimals" (a lone comma is always a decimal separator); a leading `-` is `nonPositive`; amounts that are not a safe integer in minor units are rejected (`tooLarge`).
2. **Month representation**: a Month is a `YYYY-MM` string (`MonthKey`); Month queries use the existing `date` index with a half-open range, so no timezone conversion ever touches a stored date.
3. **`lastCurrency` is updated on every save, including an edit save** (spec: "currency of the most recently saved Entry"). Editing an old THB Entry while in an EUR phase will flip the default. If you would rather only new Entries count, it is a one-line removal in `updateEntry`.
4. **Month labels and dates via `Intl.DateTimeFormat('th-TH-u-ca-gregory').formatToParts`**, assembling month + year parts myself so a device that adds an era literal (ค.ศ.) cannot leak into the label. Day headings are "วันจันทร์ 7 ธันวาคม" (weekday, day, month; no year since the Month header has it).
5. **Sheet mechanics**: closed state is `transform: translateY(100%)` + `inert` + `pointer-events:none`, never `display:none`/`visibility:hidden` (those make `focus()` fail). The ＋ handler clears `inert` directly on the DOM node, then calls `amountInput.focus({ preventScroll: true })` before the state update. Edit-open focuses the sheet container (no keypad).
6. **Save lives in the sheet header** (top right), not at the bottom, so it stays reachable with the keypad open without depending on iOS visual-viewport behaviour. Category grid is 4 columns, ≥ 60 px tall tiles.
7. **Category is required** to save (the spec's 3 actions imply tapping one); no Category is preselected.
8. **New Entry's default date is today even when another Month is displayed**; after saving, the view stays on the displayed Month (an Entry saved into a different Month is not visible until you navigate). I did not add auto-navigation.
9. Escape closes the sheet; closing blurs the active element to dismiss the keypad; double-submit is guarded.
10. Entries are read with `useLiveQuery`, so every screen update comes from IndexedDB; nothing renders (including the empty-Month text) until the first query resolves, to avoid a flash.
11. `npm test` now runs the TZ pass too; the CI workflow (`npm test`) therefore runs it. The `TZ=` prefix is POSIX-only (fine on macOS and the ubuntu runner).
12. Component tests use the real `db` singleton on `fake-indexeddb`, clearing the three tables and re-seeding in `beforeEach`; only `Date` is faked.

## Concerns / for the reviewer

1. **Not verified on a real iPhone.** The synchronous-focus + `inert` approach and the Save-in-header layout are verified in Chromium only (including a shrunk viewport as keypad stand-in). iOS Safari's keypad and `visualViewport` behaviour is unconfirmed; the on-device check belongs to Task 7. Real visible height with the iPhone's top safe area (~47 px) is about 450 px; the form content (header + toggle + grid + amount) needs about 400 px, so margins are small.
2. Save at the top right is far from the thumb for one-handed use (spec: "usable one-handed"); the alternative (bottom bar) depends on visual-viewport handling I could not test.
3. Decision 8 (an Entry saved to another Month disappears from the view) may surprise the owner.
4. The `.date-text` shows our ค.ศ. date next to the native date input, which on iOS follows the phone's calendar setting (accepted exception in the spec).
5. If a Category row were ever missing for an Entry (not possible via the hide-not-delete rule, possible after a bad Restore), the row shows `ไม่พบหมวดหมู่`.
6. Task 4 can import `MonthNav`, `useHorizontalSwipe` and `totalsForCurrency`/`totalsByCurrency`/`CURRENCIES`; `src/ui/monthNav.css` is imported by `MonthNav` itself.
