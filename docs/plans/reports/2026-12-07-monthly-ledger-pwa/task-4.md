# Task 4 report — Summary tab

Branch `worktree-agent-a6a006b5a3834b1b9`. Status: DONE (decisions listed at the end).

## Files

New
- `src/domain/summary.ts` (+ `summary.test.ts`): `percentages` (largest remainder, sums to 100), `expenseBreakdown(entries, categories, currency)`, `monthSeries(entries, currency, endMonth, count=6)`, `monthShortLabel`, `MISSING_CATEGORY`, `SERIES_MONTHS`.
- `src/db/summary.ts`: `listEntriesForWindow(endMonth, count)` — one range query over the 6 Months ending at the selected Month.
- `src/ui/summary/SummaryScreen.tsx` (replaces placeholder), `DonutChart.tsx`, `BarChart.tsx`, `summary.css`, `SummaryScreen.test.tsx`.
- `e2e/summary.spec.ts`, `docs/plans/reports/2026-12-07-monthly-ledger-pwa/summary-390.png`.

Shared file touched (one line): `src/ui/TabBar.test.tsx` — the Task 1 placeholder assertion `heading "สรุป"` no longer exists; it now asserts the Currency toggle group `สกุลเงิน` (same kind of change Task 3 made for Entries). `App.tsx` already mounted `SummaryScreen`, so it is untouched. Not touched: `src/db/categories.ts` (only `listCategories` imported), `src/ui/settings/`, `src/ui/entries/`, `src/domain/backup*`/`csv*`. Reused read-only: `MonthNav`, `useHorizontalSwipe`, `totalsForCurrency`, `CURRENCIES`, `formatMoney`, `currentMonth`/`addMonths`/`monthOf`.

## Commands and exit codes (final tree)

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | tsc + vite build, SW generated |
| `npm test` | 0 | 18 files passed, 1 skipped; 141 tests passed, 7 skipped; includes `test:tz` |
| `npm run test:tz` | 0 | Bangkok: 6 files, 68 passed, 3 skipped; Lisbon: same (`src/domain`, includes `summary.test.ts`) |
| `npm run e2e` | 0 | build + Playwright: 6 passed (offline 1, entries 4, summary 1) |
| `npm run check:precache` / `check:urls` | 0 / 0 | run once before the TabBar test edit; no new assets/URLs since |

TDD: `summary.test.ts` run red (module missing) then green (14 tests); `SummaryScreen.test.tsx` run red against the placeholder (11 failed) then green (11 passed) after the implementation. First `npm test` after implementing failed once (TabBar placeholder heading), fixed as above.

## Checklist to evidence

- [x] Unit tests for the aggregation feeding both charts, including a Month with zero Entries and a hidden Category: `src/domain/summary.test.ts` — `expenseBreakdown` (grouping, largest first, shares, hidden Category still listed, missing Category fallback, no Expense / no Entries -> `[]`, tie order, never mixes Currencies); `monthSeries` (6 Months oldest first across a year boundary, all-empty window gives 6 zero points, per-Currency, ignores Entries outside the window); `percentages` sums to 100.
- [x] Toggling currency never shows a mixed-currency number: `SummaryScreen.test.tsx` "toggling Currency never shows a number of the other Currency anywhere" seeds EUR and THB Entries in the same Month and the previous Month, toggles EUR/THB/EUR, and asserts the whole screen `textContent`, plus every `aria-label` and SVG `<title>`, contains only the active symbol (and not the other Currency's amounts). "bar chart covers ... chosen Currency only" checks the bar titles. E2E (`summary.spec.ts`) repeats it in Chromium on the rendered HTML (`€` absent in THB, `฿` absent in EUR).
- [x] Playwright screenshot at 390 wide with sample data: `docs/plans/reports/2026-12-07-monthly-ledger-pwa/summary-390.png` (committed). Seeded 27 Entries, EUR and THB, Aug 2026 – Jan 2027 (clock fixed at 2027-01-15 so January 2027, the Month with data, is the opening Month; assertions check the figures `€2,750.00` / `€1,939.15` / `€810.85`). The PNG is a full-height capture (page `height`/overflow lifted) so the figures, donut + legend and bar chart are all visible at 390 px width; the live viewport is 390x844 and scrolls.

Other spec items
- Month selector: same `MonthNav` + swipe as Entries (arrows and swipe tested).
- EUR | THB toggle (`aria-pressed`), default `meta.lastCurrency`, EUR when none (tested both). The toggle choice is local screen state; it is not written to `meta`.
- Income / Expense / balance for the selected Month and Currency; negative balance `-€5.00` (tested).
- Donut and bars are hand-drawn SVG (circles with dasharray for the donut, rects for the bars); no chart library, no new dependency. Both have an accessible name; each slice/bar has a `<title>` with the formatted amount.
- Legend: swatch + icon + name + amount + %; ≥ 44 px rows (e2e). Hidden Categories still appear (tested).
- Bars: last 6 Months ending at the selected Month, short Thai month names, Gregorian year printed under the first bar and every January; y-scale label is the max value in the active Currency's symbol.
- E2E also checks: toggle and arrow tap targets ≥ 44, no horizontal overflow at 390 px.
- Offline/no network: nothing added; `check:precache` and `check:urls` pass.

## Thai copy I introduced (needs owner review)

- `รายจ่ายตามหมวดหมู่` (donut card title and accessible name)
- `รายรับ-รายจ่าย 6 เดือนล่าสุด` (bar card title); the SVG's accessible name is `รายรับและรายจ่าย 6 เดือนล่าสุด`
- Empty state: `ไม่มีรายการ EUR ในเดือนนี้` / `ไม่มีรายการ THB ในเดือนนี้`
- No Expense in a Month that has Income: `ไม่มีรายจ่ายในเดือนนี้`
- Share under 1%: `<1%`
- Reused from Task 3: `รายรับ`, `รายจ่าย`, `คงเหลือ`, `สรุปเดือน` (region label), `สกุลเงิน` (toggle group label), month arrows, `ไม่พบหมวดหมู่` fallback
- Bar tooltips / SVG titles: `รายรับ ม.ค. 2027 €…`, `รายจ่าย …`

## Decisions not stated by the spec

1. **Empty state replaces everything below the toggle** (figures, donut and bars) when the selected Month has no Entries in the selected Currency, even if earlier Months in the bar window have data. Literal reading of the spec. Easy to change if the owner wants the trend to stay visible.
2. A Month with Income but no Expense shows the figures and bars, and `ไม่มีรายจ่ายในเดือนนี้` in the donut card instead of an empty donut.
3. Percentages are whole numbers using largest remainder so the legend sums to exactly 100; a share under 0.5% rounds to 0 and displays as `<1%`.
4. Donut colours: fixed 10-colour palette cycling by legend order; the swatch beside each row carries the mapping, so colour is not the only cue (amount, % and name are always shown). With more than 10 Categories colours repeat. Income green / Expense red reused from Entries.
5. Bars show no per-bar value labels (390 px is too narrow for 12 labels); exact values are in the `<title>` tooltips and the selected Month's exact figures are in the card above. The only axis label is the maximum.
6. Light rendering only (the app declares `color-scheme: light`); no dark theme was added.
7. New `src/db/summary.ts` rather than editing `src/db/entries.ts` (Task 3's file).
8. The screen waits for entries, categories and meta before rendering the Month body, to avoid a flash of EUR when the default is THB.

## Concerns / reviewer focus

- Sample-data screenshot is Chromium, not iOS Safari; emoji glyphs and Thai fonts will differ on device (Task 7).
- Thai copy above is mine and unreviewed by the owner.
- First reviewer focus: the "never mixes Currencies" test in `SummaryScreen.test.tsx` and the aggregation in `src/domain/summary.ts`.
