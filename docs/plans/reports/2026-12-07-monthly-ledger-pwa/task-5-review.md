# Task 5 review (tier 1) — Settings: Category management

Verdict: **PASS**. Blocking findings: none. Advisory findings: 6.

Reviewed: commit 6060ec8 against base d962b8c, in the worktree on branch `worktree-agent-ab084ec0007f5bfa0`.

## 1. Spec compliance

| Requirement | Result |
|---|---|
| Icon pick-set is exactly the 30 emoji, in order, with all defaults | OK. I parsed the plan's Global Constraints line and `src/domain/categoryIcons.ts` and compared them byte for byte: 30 and 30, identical lists. Every default Category icon is in the set. |
| List grouped by kind in `order` | OK. `listCategories` uses `orderBy('order')`, and `CategorySection.tsx` filters by kind. |
| Add with name and icon | OK. `addCategory` takes the highest `order` plus 1. The icon must be picked explicitly (session ruling). An icon outside the set is rejected with `badIcon`. |
| Rename and change icon | OK. `updateCategory` does both in one transaction. Entries are never touched. |
| Reorder up/down with consistent `order` values | OK. `moveCategory` swaps `order` with the nearest visible sibling of the same kind, inside one transaction, so values stay unique. The first row's ▲ and the last row's ▼ are `disabled`. The function also returns false at the edges. |
| Delete rule (hide if used, delete if unused) decided atomically | OK. `deleteCategory` (`src/db/categories.ts`) runs one `rw` transaction over `categories` and `entries`: count Entries, then hide or delete. There is no race. |
| Hidden Categories in a collapsed section with "แสดงอีกครั้ง" | OK. They sit in a `<details>` that is closed by default, shown only when at least one exists. Unhide restores the old position, because `order` is kept. |
| Names unique per kind (trimmed, case-insensitive), empty rejected, Thai message | OK. `checkCategoryName` does this; hidden Categories count as taken. Errors show in `role="alert"` as `มีหมวดหมู่ชื่อนี้อยู่แล้ว` and `ใส่ชื่อหมวดหมู่`. |
| Thai-only UI | OK. All strings are Thai. Emoji and the ▲/▼ glyphs are not text. |
| Tap targets ≥ 44 px | OK. CSS sets `min-height` 44 or 48 on the controls. The e2e test measures the bounding boxes at 390x844 and passes. |
| Confirmation before delete or hide | OK. An inline `role="alertdialog"` with a different message for hide and for delete. |
| File ownership | OK. The diff touches only Task 5 files and new files. Nothing in `src/ui/summary/`, `src/ui/entries/`, `backup*`/`csv*`, `DataSection`, `ProbeSection`, `SettingsScreen` or `index.css`. |
| CSS leakage | OK. All classes in `categories.css` use the `cm-` prefix. The only non-prefixed selector, `.category-section h3`, is scoped to the section. `--cat-danger` is declared on `.category-section`. The old `cat-btn`/`cat-name` collision with `entries.css` is gone. |

Session rulings applied and not flagged: hiding the last visible Category of a kind is allowed; a new Category needs an explicit icon pick.

## 2. Findings (all advisory)

| # | Severity | Confidence | Class | Finding |
|---|---|---|---|---|
| A1 | low | high | advisory | `CategoryEditor.tsx:70` and `:76`. The confirm text ("hide" or "delete") is chosen from a count taken when the delete button is tapped. The real decision is made again inside the transaction at confirm time, so the two can disagree. The risk is one-directional and safe: if an Entry appears after the prompt, the user is told "ลบ" but the Category is hidden, so no data is lost. It is unreachable in a single-user app. |
| A2 | low | high | advisory | `CategorySection.tsx:74`. `void unhideCategory(c.id)` has no error handling, while the other actions show `บันทึกไม่สำเร็จ`. `moveCategory` at `CategorySection.tsx:~100` is the same. A failure would be silently ignored. |
| A3 | low | medium | advisory | No maximum name length. Rows wrap, so layout is safe, but a very long name could crowd the Entry form's Category grid (Task 3 UI). The worker flagged this. |
| A4 | low | medium | advisory | A duplicate name that collides with a hidden Category shows the generic duplicate error, and the user may not know why because the hidden one is collapsed. Counting hidden names as taken is correct, since it prevents a duplicate on unhide; only the wording could mention it. |
| A5 | low | medium | advisory | Tapping another row while an editor has unsaved edits replaces the editor without warning (`CategorySection.tsx:43`, single `editing` state). The edits are lost silently. |
| A6 | info | high | advisory | The "past Summaries unchanged" criterion is shown only through Entries and `totalsByCurrency`, because Task 4 is not on this branch. Re-check manually after Task 4 and Task 5 are merged. This is also listed under cannot verify. |

## 3. Verification (run by me in the worktree)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | Installed. |
| `npm run build` | 0 | `tsc -b` and the vite build passed. |
| `npm test` | 0 | 20 files passed and 1 skipped; 163 tests passed and 7 skipped. The built-in TZ passes then ran: 7 files, 64 tests passed and 3 skipped, in each zone. |
| `npm run test:tz` | 0 | 7 files, 64 tests passed and 3 skipped (Asia/Bangkok and Europe/Lisbon). |
| `npm run e2e` | 0 | 8 passed (5 existing, 3 new in `e2e/categories.spec.ts`). |

`git status` shows only the untracked `task-5-package.md`. The tree is otherwise clean after the runs.

## 4. Cannot verify from the diff

- Behaviour with Task 4's Summary screen. Task 4 is not on this branch, so I could not check that past Summaries stay unchanged.
- Real iPhone behaviour: `autoFocus` opening the keypad, whether the 16 px input font stops the focus zoom, and the actual feel of the tap targets.
- The Thai copy the worker added (listed in its report) needs owner review. The spec fixes only "แสดงอีกครั้ง".
- Whether Task 6 Restore keeps a Category's `order` and `hidden` values. `moveCategory` and the unhide-in-place behaviour assume unique `order` values.

## 5. Risky spots

- `order` is global across kinds. Reorder swaps `order` with the visible sibling and skips hidden ones. If Restore ever imports duplicate `order` values, the swap could leave ties. Today the field is only written by seeding and Task 5, so it stays unique.
- `addCategory`, `updateCategory` and `moveCategory` take locks on `categories` only. That is correct, since they never read `entries`.
- Nothing in Task 5 stops Entry creation from using a Category that is hidden or deleted between form open and save. That is Task 3 code and out of scope here; mentioned for the final gate.
