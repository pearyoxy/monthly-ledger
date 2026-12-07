# Task 3 review (Tier 1) — Entries: add, edit, delete, month list

Worktree: `/Users/phraephaksai/Projects/monthly-ledger/.claude/worktrees/agent-a5854e8a742c7e236`, branch `worktree-agent-a5854e8a742c7e236`, HEAD `d7b3db1`, base `1181848`.

## Verdict: PASS

No blocking findings. 10 advisory findings for Tier 2 (all low or low-medium).

## Verification (run by me)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | clean install |
| `npm run build` | 0 | `tsc -b` + vite build; PWA precache 15 entries |
| `npm test` | 0 | 16 files passed, 1 skipped; 116 tests passed, 7 skipped; then chained `test:tz` |
| `npm run test:tz` | 0 | Bangkok: 5 files, 54 passed, 3 skipped. Lisbon: 5 files, 54 passed, 3 skipped |
| `npm run e2e` | 0 | 5 passed (Task 1 offline + 4 new Entries specs) |
| `TZ=<zone> vitest run src/domain/todayLocal.tz.test.ts --reporter=verbose` (both zones) | 0 | In each zone the zone-guard test and that zone's 3 cases run; the other zone's 3 cases skip |

Extra measurement: Playwright at 390x844 shrunk to 390x508 after tapping ＋ (emulated keypad): Save y 6-50, last Category tile bottom 332, amount input 378-426. Adding the ~47 px iPhone top inset gives amount bottom about 473, under 508, so about 35 px of slack.

## Spec compliance

Checked against the Task 3 text and every Global Constraint it touches. All met unless listed under "Cannot verify".

- Amount parse (`money.ts`): accepts `.` and `,`, rejects `1,234.50`, `1.234,50`, more than 2 decimals, 0, negatives. It uses integer arithmetic and rejects unsafe integers. Tests cover each case.
- Amount format: `€1,234.56`, `฿1,234.56`, `-€5.00`, always 2 decimals. Tested.
- Integer minor units end to end. `toEntryFields` omits an empty note, and `put` replaces the whole record, so clearing a note on edit works.
- Local dates: `todayLocal` and `currentMonth` use local date parts. There is no `toISOString` in production code. Month queries use a half-open string range on the `date` index.
- Month label and dates use `th-TH-u-ca-gregory` with `formatToParts`. Tested ("มกราคม 2027", not 2570).
- Per-Currency totals: `totalsByCurrency` never mixes. A Currency with no Entries is omitted. The UI test asserts no `฿` in the EUR block and no `€` in the THB block (ADR-0002).
- New-Entry defaults: Expense, `meta.lastCurrency` else EUR, today. Tested, including THB after a saved THB Entry.
- Within-day order is newest `createdAt` first. Tested with createdAt 10/20/30.
- Empty Month text "ยังไม่มีรายการในเดือนนี้" plus the hint "แตะ ＋ เพื่อเพิ่มรายการ". Tested in unit and e2e.
- Hidden Category: excluded for new Entries, shown and selected when editing (`categoriesForForm`). Tested.
- iOS keyboard rules:
  - The sheet is always mounted, `inert` and off-screen when closed, never `display:none`.
  - `openNew` clears `inert` and calls `amountRef.focus()` synchronously before `setSheet`.
  - The Category grid is above the amount field. Verified by e2e geometry.
  - Tapping a Category does not blur the amount. e2e types, taps a Category, then taps Save.
  - Save is in the sheet header (session ruling: acceptable).
  - `inputmode="decimal"` is present.
- Tap targets are at least 44 px. e2e measures them; CSS shows 48 px arrows, a 56 px FAB and 60 px Category tiles.
- Safe-area insets are applied to the sheet header, sheet body and FAB.
- Thai-only UI apart from ISO currency codes (see F6).
- Delete confirmation is in-sheet, with cancel and confirm. Tested.
- ‹ › arrows and swipe both work. Swipe thresholds are tested in `swipe.test.ts` and in the screen test.
- ค.ศ. date text is shown next to the native picker.
- 3-action recording is tested in the component test and in e2e.
- The component tests cover "add appears under the right day", "edit amount updates totals" and "delete removes".

### File ownership

`git diff --name-only 1181848 HEAD` shows no edits to `src/ui/summary/`, `src/db/categories.ts`, `CategorySection.tsx`, `DataSection.tsx`, `src/domain/backup*` or `csv*`. `src/index.css` and `App.tsx` are also untouched. Task 3 CSS is in its own files.

### Change to Task 1 `TabBar.test.tsx`: legitimate

The only change replaces `getByRole('heading', { name: 'รายการ' })` with `getByRole('button', { name: 'เพิ่มรายการ' })`. The Task 1 `EntriesScreen` was a placeholder whose only content was `<h1>รายการ</h1>`, and Task 3 replaced it as the plan intends. The tab `aria-selected` assertion on the line above is unchanged. The new assertion still proves the Entries screen mounted. The summary and settings switching assertions are untouched. It does not mask a regression.

### TZ tests: really run under both zones at 00:30

- `test:tz` runs `TZ=Asia/Bangkok vitest run src/domain && TZ=Europe/Lisbon vitest run src/domain`.
- The verbose runs show the zone-guard test (`Intl...timeZone === process.env.TZ`) passing in each zone, with only the other zone's block skipped.
- Bangkok: `new Date(2027,0,1,0,30).toISOString()` is `2026-12-31...` while `todayLocal` returns `2027-01-01`, so the test would fail if `toISOString` were used.
- Lisbon: 00:30 on 2027-06-15 (UTC+1) has `toISOString` giving 06-14 while `todayLocal` gives 06-15, plus a winter case.
- `npm test` chains `test:tz`, so CI covers it.
- Limits are in F7.

### Thai copy introduced

Correct and clear, with two exceptions:
- F2: the `tooLarge` message is misleading.
- F3: `1,234` gets a "decimals" message.

Everything else reads naturally: รายจ่าย/รายรับ, หมวดหมู่, สกุลเงิน, จำนวนเงิน, วันที่, หมายเหตุ (ไม่บังคับ), บันทึก, ลบรายการ, "ลบรายการนี้ใช่หรือไม่?", คงเหลือ, "เลือกหมวดหมู่", "บันทึกไม่สำเร็จ ลองอีกครั้ง", "จำนวนเงินต้องมากกว่า 0", "ทศนิยมไม่เกิน 2 ตำแหน่ง".

## Findings (all advisory)

| # | Sev | Conf | Class | Location | Finding |
|---|---|---|---|---|---|
| F1 | low | high | advisory | `src/ui/entries/EntryForm.tsx:12-13` | The `format` and `tooLarge` errors share the text "จำนวนเงินไม่ถูกต้อง ไม่ต้องใส่ตัวคั่นหลักพัน". For `tooLarge` (unsafe-integer amount) the thousands-separator hint is misleading. Use a separate message such as "จำนวนเงินมากเกินไป". |
| F3 | low | high | advisory | `src/domain/money.ts:21-23`, `EntryForm.tsx:11` | Input `1,234` (a plausible thousands-separator attempt) is reported as "ทศนิยมไม่เกิน 2 ตำแหน่ง". It is rejected as the spec requires, but the message does not explain why. Consider a combined hint for the single-separator, 3-digit case. |
| F2 | low | medium | advisory | `src/ui/entries/EntriesScreen.tsx:54-68` | `openNew` reads `meta?.lastCurrency` and `categories` from live queries. If ＋ is tapped before the queries resolve (first paint after launch), the default is EUR even when the last Currency was THB, and the grid is empty until categories load. The window is milliseconds and `entries && categories` gates the list but not the FAB. Consider disabling ＋ until `meta` and `categories` are loaded. This would not break the synchronous-focus rule. |
| F4 | low | medium | advisory | `src/domain/entryDraft.ts:55-61` | In edit mode, a hidden Category stays in the grid only while it is the selected one. If the owner picks another Category, or toggles kind and back, the hidden one disappears and cannot be re-selected without cancelling. Acceptable behaviour, but unstated in the spec. |
| F5 | low | medium | advisory | `src/ui/entries/EntryForm.tsx:55-63` | `aria-modal` and `inert` are set only on the sheet. While it is open, the FAB, tab bar and list stay focusable and reachable by screen reader and hardware keyboard behind the sheet (visually covered by z-index 30). Setting `inert` on the background while open would complete the modal behaviour. No effect on touch use. |
| F6 | low | low | advisory | `EntryForm.tsx:139`, `EntriesScreen.tsx:144` | The ISO codes `EUR` and `THB` appear as Latin text in the toggle and totals block, and `0.00` appears as a placeholder. This is arguably required by "Currencies are exactly EUR and THB", but the Thai-only rule is strict. Flag for owner or Tier 2 judgement. |
| F7 | low | medium | advisory | `src/domain/todayLocal.tz.test.ts` | The TZ tests pass an explicit `now` rather than faking the system clock and calling `todayLocal()` with no argument. The default-argument path is therefore not exercised at 00:30. That path is a single `new Date()`, so the risk is tiny. `src/ui` tests (which call `todayLocal()` via a faked `Date`) are not in the TZ runs, so no UI behaviour is tested under Bangkok or Lisbon. |
| F8 | low | high | advisory | `package.json:11-12` | `test:tz` uses the POSIX `TZ=... cmd` prefix. This is fine on macOS and the ubuntu runner, but it breaks on Windows shells. Acceptable for this project, but `npm test` now fails there. `cross-env` or a vitest `globalSetup` would remove the limit. |
| F9 | low | low | advisory | `src/db/entries.ts:25,41` | `meta.update(META_ID, ...)` returns 0 and does nothing if the meta row is missing, so `lastCurrency` would silently not persist. The row is always seeded at first launch, and a Restore keeps it, so this is unlikely. |
| F10 | info | high | advisory | `src/ui/entries/EntriesScreen.test.tsx` | The jsdom focus test cannot prove `inert` is lifted, because jsdom does not enforce inert on `focus()`. The e2e test covers it in Chromium, which does enforce inert. iOS Safari behaviour is unverified (see below). |

## Cannot verify from the diff or in this environment

- Real iPhone behaviour:
  - the keypad opening from the synchronous focus on an `inert`-toggled, translated sheet (iOS Safari 15.5+ supports `inert`);
  - `visualViewport` behaviour with the keypad open;
  - the actual keypad height. The e2e uses a 336 px stand-in with about 35 px of slack once the top inset is added; the real decimal pad is probably shorter, but this is unconfirmed.
  This is deferred to Task 7 on-device acceptance, as the worker states.
- The native date picker's display under the phone's calendar setting. This is the accepted exception, but the paired ค.ศ. text is shown.
- One-handed usability of Save at the top right. This was accepted by session ruling, but it is a thumb-reach risk on a 844 px-tall phone.

## Risky spots for Tier 2

1. `openNew` / `inert` / synchronous `focus()` in `EntriesScreen.tsx:54-68`. This is the core iOS bet, verified only in Chromium.
2. The Save-in-header layout. The e2e uses a viewport shrink rather than real iOS keypad behaviour.
3. `lastCurrency` is updated on edit saves. This was accepted by session ruling, but it can flip the default when an old Entry is edited.
4. Entries saved into a non-displayed Month vanish from view. This was accepted by session ruling, with no auto-navigation.
5. `npm test` now takes about twice as long because it runs the domain suite 3 times in total. It is still fast.
