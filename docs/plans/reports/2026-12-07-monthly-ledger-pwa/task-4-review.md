# Task 4 review (tier 1) — Summary tab

Worktree: /Users/phraephaksai/Projects/monthly-ledger/.claude/worktrees/agent-a6a006b5a3834b1b9, HEAD ba3426c, BASE d962b8c.

## Verdict: PASS (0 blocking, 6 advisory)

The implementation meets the Task 4 spec and the Global Constraints. All verification commands pass. The one meaningful weakness is the test-strength gap in A1, which the Playwright test covers (see A1 for why I left it advisory).

## Verification (run by me, final tree)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | clean install |
| `npm run build` | 0 | tsc + vite, SW generated, 15 precache entries |
| `npm test` | 0 | all files pass, includes the tz run (Bangkok / Lisbon: 6 files, 68 passed, 3 skipped) |
| `npm run test:tz` | 0 | 6 files, 68 passed, 3 skipped |
| `npm run e2e` | 0 | 6 passed (offline, entries x4, summary) |

The e2e run rewrites `summary-390.png`. `git status` afterwards shows the PNG unchanged, so the capture is deterministic.

### Mutation check of the "never mixes Currencies" test
I ran these in a scratch copy of the worktree under the scratchpad (source untouched). Command: `vitest run src/ui/summary src/domain/summary.test.ts`. Baseline: 25 passed.

| Mutation | Caught? |
|---|---|
| A. `totalsForCurrency` ignores currency | Yes (domain unit test and bar-chart screen test). The "toggling" test did not fail. |
| B. `expenseBreakdown` ignores currency | Yes ("never mixes Currencies" and "toggling") |
| C. `monthSeries` forces currency on all Entries | Yes (domain unit test and bar-chart screen test) |
| D. Headline Income / Expense / balance computed over mixed Entries (summed across Currencies, rendered in the active symbol) | **No. All 25 pass.** |
| E. All Entries relabelled to the active Currency in the screen | Yes (toggling test, empty-state test) |

Why D escapes: the toggling test checks that the other Currency's symbol is absent, that `€111.00` appears somewhere in the container, and that `9,999.00` is absent. A mixed headline of `€10,110.00` contains no `฿` and no `9,999.00`. `€111.00` is still present through the legend and bar `<title>`s. The test does not scope any assertion to the `สรุปเดือน` region. The Playwright test would catch D, because it asserts `€2,750.00` / `€1,939.15` / `€810.85` in the region while THB Entries exist in the same Month. I did not run mutation D under Playwright; I judged it from the assertions.

## Spec compliance

- Month selector: reuses `MonthNav` and `useHorizontalSwipe`, as the Entries tab does. Arrows and swipe are tested.
- EUR | THB toggle: `aria-pressed`. It defaults to `meta.lastCurrency`, and EUR when none. Both cases are tested. The screen waits for meta before rendering the body, so there is no EUR flash.
- Income / Expense / balance: `totalsForCurrency` for the Month and Currency. `-€5.00` is tested. Format goes through `formatMoney`.
- Donut: hand-drawn SVG circles with dasharray. The legend shows icon, name, amount and %. Hidden Categories and missing-Category rows are included. `percentages` uses largest remainder and sums to 100. Under 1% shows `<1%`, so the displayed legend sums sensibly.
- Bar chart: 6 Months ending at the selected Month, built with `addMonths` and `date.slice(0,7)`. It is tested across a year boundary, with Thai short labels via `th-TH-u-ca-gregory`, and the Gregorian year under the first bar and each January. The window query uses the indexed `date` field with a half-open range.
- Empty state: Thai, per the session ruling.
- No chart library and no new dependency. `check:precache` and `check:urls` were reported as passing; the build and offline e2e pass in my run.
- Thai-only UI. EUR / THB codes are the Currency names themselves.
- Tap targets: toggle, arrows and legend rows are checked at 44 px or more in e2e, which passed.
- ADR-0002: no cross-Currency number found. See the A1 test gap.
- Screenshot `summary-390.png`: viewed. At 390 px the Thai labels render, there is no overflow, the figures, donut, legend (10 rows) and bars are readable, and bar months run ส.ค. 2026 to ม.ค. 2027.

### File ownership
- `src/db/categories.ts`, `src/ui/settings/`, `src/ui/entries/`, `src/domain/backup*` and `csv*`: untouched.
- `src/ui/TabBar.test.tsx` (1 assertion): **legitimate**. The Task 1 placeholder `heading "สรุป"` no longer exists. `MonthNav` now owns the h1, so the old assertion would be wrong. The replacement asserts the real screen's `สกุลเงิน` group, and Task 3 made the same kind of change for Entries. See A5.
- New `src/db/summary.ts`: outside the literal ownership ("`src/ui/summary/` and new `src/domain/` pure files"), but it is a new file that conflicts with nothing. See A4.

## Findings

| # | Sev | Conf | Class | Location | Finding |
|---|---|---|---|---|---|
| A1 | low-medium | high | advisory | `src/ui/summary/SummaryScreen.test.tsx` "toggling Currency never shows a number of the other Currency anywhere" | The test does not fail if the headline Income / Expense / balance mixes Currencies and renders in the active symbol (mutation D). The checks are only symbol absence, `€111.00` anywhere, and `9,999.00` absent. Fix: assert exact region text, e.g. `within(figures()).getByText('€300.00')` for income, plus `€111.00` expense and the balance, for both Currencies, and assert `€10,110.00` (or any sum) is absent. I kept this advisory (not blocking) because the production code is correct and the e2e test would catch it. Raise it if the gate wants unit-level coverage of the ADR. |
| A2 | low | low | advisory | `SummaryScreen.tsx:~21-27` | When the Month changes, I am not sure whether `useLiveQuery` holds the old `entries` or returns `undefined`. If it holds the old value, then `monthEntries` (filtered to the new month) could be empty for one frame and flash the empty state "ไม่มีรายการ ..." before the data arrives. Not reproduced. Worth a quick manual check on a device. |
| A3 | low | medium | advisory | `SummaryScreen.tsx` (donut `<ul aria-label>`) / `DonutChart.tsx` | The legend list and the donut SVG share the accessible name `รายจ่ายตามหมวดหมู่` (the SVG's label adds the total). Not a conflict (different roles), but screen-reader users hear it twice. The tests rely on `getByRole('list', ...)` and `getByRole('img', ...)`. |
| A4 | low | high | advisory | `src/db/summary.ts` | A new `src/db` file is outside Task 4's stated ownership. It avoids editing Task 3's `entries.ts`, so it is conflict-free; I record it as a scope deviation the worker disclosed (decision 7). |
| A5 | info | high | advisory | `src/ui/TabBar.test.tsx` | Shared-file edit (1 line), judged legitimate above. The Task 7 reviewer should expect it in the diff. |
| A6 | low | medium | advisory | `BarChart.tsx` | Bars have no per-bar value labels, only the max on the y-axis and `<title>` tooltips (hover only). On a touch device (iPhone) tooltips are not discoverable, so exact per-Month values for earlier Months are not reachable. The selected Month's exact figures are in the card above. The spec does not require labels. This is a UX note for Task 7. |

Other items the worker flagged, which I confirmed as not blocking:
- Thai copy introduced in Task 4 needs owner review (listed in `task-4.md`).
- Chromium rendering, not iOS Safari. Emoji and Thai font fallback are a Task 7 item.
- With more than 10 Categories the palette repeats. The swatch and name carry the mapping, so it is only a visual ambiguity.

## Cannot verify from the diff
- iOS Safari rendering of the SVGs, emoji glyphs, Thai fonts and swipe behaviour (Task 7 on-device).
- Real `th-TH-u-ca-gregory` short-month output on the owner's iOS version. Chromium and Node ICU give ม.ค. etc.; iOS ICU may differ in punctuation.
- The Thai copy's naturalness (owner review).
- Whether Dexie's `useLiveQuery` flashes the empty state on a Month change (A2).

## Risky spots
- The headline-figure path in `SummaryScreen.tsx` (`totalsForCurrency(monthEntries, currency)`) is protected only by e2e, not by unit tests (A1).
- Largest-remainder percentages: a Category under 0.5% can show `<1%` while others are rounded up. The sum is still 100, which is intended.
- The donut uses stroke-dasharray with a fixed 1.5 gap. A slice shorter than the gap draws at a 0.5 minimum length. This is cosmetic.
