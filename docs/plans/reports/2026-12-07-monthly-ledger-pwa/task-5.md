# Task 5 report — Settings: Category management

Branch `worktree-agent-ab084ec0007f5bfa0`. Status: DONE_WITH_CONCERNS (concerns at the end).

## Files

New
- `src/domain/categoryIcons.ts` (+ test): `CATEGORY_ICONS` (the 30 emoji, extracted programmatically from the plan line so variation selectors and the ZWJ family emoji are byte-identical), `isPickableIcon`.
- `src/domain/categoryNames.ts` (+ test): `normalizeCategoryName` (trim), `checkCategoryName(name, kind, categories, exceptId?)` returning `{ok,name}` or `{ok:false,error:'empty'|'duplicate'}`; per kind, trimmed, case-insensitive, hidden Categories count as taken.
- `src/ui/settings/CategoryEditor.tsx`: inline editor (name, 30-icon grid, save, cancel, delete with confirm).
- `src/ui/settings/categories.css`: all classes prefixed `cm-` (see deviation 3).
- Tests: `src/db/categories.test.ts` (20), `src/ui/settings/CategorySection.test.tsx` (17), `src/domain/categoryIcons.test.ts` (3), `src/domain/categoryNames.test.ts` (7), `e2e/categories.spec.ts` (3).

Modified (owned)
- `src/db/categories.ts`: `listCategories` kept; added `addCategory`, `updateCategory` (rename and/or icon), `moveCategory`, `deleteCategory` (returns `'hidden' | 'deleted' | 'notFound'`), `unhideCategory`, `countEntriesInCategory`. Every multi-step write is one Dexie transaction.
- `src/ui/settings/CategorySection.tsx`: the real section (was a stub).

Shared files touched: none. `SettingsScreen.tsx`, `src/ui/summary/`, `src/ui/entries/`, `DataSection`, `ProbeSection`, backup/csv are untouched. No schema change (`order`, `hidden` already existed).

## Commands and exit codes (final tree, after `npm ci` in this worktree)

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | tsc -b + vite build ok |
| `npm test` | 0 | vitest: 20 files passed, 1 skipped, 163 passed / 7 skipped; then its built-in TZ passes (7 files, 64 passed / 3 skipped, each zone) |
| `npm run test:tz` | 0 | Asia/Bangkok and Europe/Lisbon, `src/domain` (includes the two new domain test files) |
| `npm run e2e` | 0 | build + Playwright chromium: 8 passed (5 existing + 3 new in `e2e/categories.spec.ts`) |
| `npm run check:precache` / `check:urls` | 0 / 0 | extra: new CSS/JS precached, no foreign URLs |

TDD: all four test files were written before the implementation and run once: 37 of 40 failed (the 3 passing were the icon-set tests, whose module I had already generated), then the implementation was written and everything went green on the first run. I did not mutation-test the tests.

## Checklist to evidence

- [x] Deleting a used Category hides it; past totals unchanged; gone from the Entry form
  - `categories.test.ts` "hides a used Category and leaves its Entries untouched" (`hidden: true`, entry rows deep-equal before/after).
  - `CategorySection.test.tsx` "hides a used Category: rows and totals unchanged, ..." drives the real UI (edit, ลบหมวดหมู่, confirm text contains ซ่อน, tap ซ่อน): Category `hidden`, both Entries unchanged, `totalsByCurrency` equal before and after, appears under "หมวดหมู่ที่ซ่อนอยู่ (1)".
  - "a hidden Category is no longer offered in the Entry form but its Entries still show it": renders the real `EntriesScreen`, the Month row still shows บันเทิง, the ＋ form's Category grid has no บันเทิง button and still has อาหาร.
  - `e2e/categories.spec.ts` (real Chromium): save an Expense in บันเทิง, hide it in Settings, back on Entries the row still shows `-€12.50`, the totals card still shows `€12.50`, and the ＋ form has no บันเทิง button.
  - "Past Summaries": the Summary tab is Task 4 (parallel). Summaries are computed from Entries and the Category row is kept, so they cannot change; evidence is the unchanged Entries/totals above. Not tested against Task 4's screen.
- [x] Deleting an unused Category removes it: `categories.test.ts` "removes an unused Category outright"; component test "removes an unused Category outright after confirming" (row gone, row absent from the DB, no hidden section appears).
- [x] Duplicate name rejected with Thai message: `categoryNames.test.ts` (trim, case-insensitive, hidden counts, other kind allowed, rename-to-self allowed); `categories.test.ts` (add and rename rejected, DB unchanged); component tests for add and rename show `มีหมวดหมู่ชื่อนี้อยู่แล้ว` in a `role="alert"` and keep the editor open with the typed text.
- [x] Component test per operation (`CategorySection.test.tsx`): add (name + 🎁, lands last in Income, trimmed), rename (keeps its place, icon), change icon (current icon `aria-pressed`, new one stored and shown), reorder (up then down; first row up and last row down disabled), unhide (collapsed `<details>`, open it, "แสดงอีกครั้ง บันเทิง", Category back in its original position between ช้อปปิ้ง and ส่งเงินครอบครัว).

Other spec items
- Grouped by kind in `order`; hidden ones only in the collapsed `<details>` (rendered only when at least one exists).
- Icon pick-set is exactly the 30 emoji: test compares to the plan string; component test asserts the editor shows exactly those 30 buttons in order; `addCategory`/`updateCategory` reject an icon outside the set (`badIcon`); all default icons are in the set.
- New Category goes last in its kind; empty names rejected (`ใส่ชื่อหมวดหมู่`).
- Confirm before either delete outcome (`role="alertdialog"`); the choice (hide or delete) is decided inside one transaction at confirm time.
- Tap targets (e2e measures bounding boxes at 390x844): row, ▲, ▼, เพิ่มหมวดหมู่, all 30 icon buttons (checked 0, 5, 29: 48 px high), name input, บันทึก, ยกเลิก, ลบหมวดหมู่ all at least 44x44; the icon grid's right edge is inside the viewport. A 390x844 screenshot of the open editor was checked by eye.
- Persistence: e2e adds a Category, moves it, renames it, reloads, and checks the order.
- Offline: no network use; precache and URL checks pass.

## Thai copy I introduced (spec gives none besides "แสดงอีกครั้ง"; needs owner review)

- Section/groups: `หมวดหมู่`, `รายรับ`, `รายจ่าย`
- Row: `แก้ไข` (visible hint), aria-labels `เลื่อนขึ้น <ชื่อ>`, `เลื่อนลง <ชื่อ>`
- Buttons: `เพิ่มหมวดหมู่`, `บันทึก`, `ยกเลิก`, `ลบหมวดหมู่`, `ลบ`, `ซ่อน`; field labels `ชื่อ`, `ไอคอน`; editor aria-label `ตัวแก้ไขหมวดหมู่`
- Hidden section: `หมวดหมู่ที่ซ่อนอยู่ (n)`, button `แสดงอีกครั้ง` (aria-label `แสดงอีกครั้ง <ชื่อ>`)
- Confirm, unused: `ลบ “<ชื่อ>” ใช่หรือไม่?`; confirm, used: `“<ชื่อ>” มีรายการอยู่ จะซ่อนไม่ให้เลือกในรายการใหม่ (รายการเดิมไม่เปลี่ยน)`; aria-label `ยืนยันการลบหมวดหมู่`
- Errors: `ใส่ชื่อหมวดหมู่`, `มีหมวดหมู่ชื่อนี้อยู่แล้ว`, `เลือกไอคอน`, `ไม่พบหมวดหมู่นี้`, `บันทึกไม่สำเร็จ ลองอีกครั้ง`

## Decisions not stated by the spec

1. `order` is global across kinds (Task 1), so a new Category gets `max(order) + 1` over all Categories: unique and last within its kind. Reorder swaps `order` values with the nearest visible Category of the same kind (hidden ones are skipped but keep their order), so orders stay unique and an unhidden Category returns to its old place.
2. Rename and icon change share one editor opened by tapping the row; delete lives in that editor (not as a separate row button) to keep rows compact for 390 px width. Only one editor is open at a time.
3. A new Category requires an explicitly chosen icon (no default preselected); the error is `เลือกไอคอน`.
4. Hidden Categories cannot be deleted or renamed, only shown again. Their names still block duplicates (so unhiding can never create one).
5. "Case-insensitive" is `toLowerCase()` on the trimmed name (Thai has no case; this affects Latin names).
6. No maximum name length was specified, so none is enforced (the row wraps long names).
7. Save failures (unexpected DB errors) show `บันทึกไม่สำเร็จ ลองอีกครั้ง`; double taps are guarded while an action runs.

## Deviations

1. The first draft reused the class names `cat-btn`, `cat-name`, ... that `entries.css` already defines for the Entry form grid; the screenshot showed the layout clash. Fixed by prefixing all my classes `cm-`. `entries.css` was not touched.
2. `getByRole('tab')` (not `button`) for the tab bar in the new e2e, matching `TabBar`.
3. Added `e2e/categories.spec.ts` (not requested) because tap-target sizes and the hide-then-Entry-form flow are only meaningful in a real browser with CSS.

## Concerns / for the reviewer

1. Hiding or deleting the last visible Category of a kind is allowed; the Entry form then offers none for that kind (it can be fixed from Settings). Spec does not forbid it; no guard added.
2. The Summary tab (Task 4) was not on this branch, so "past Summaries unchanged" is shown through Entries and `totalsByCurrency`, not through Task 4's screen. Worth a quick manual check after merging both.
3. Not verified on a real iPhone (name input uses 16 px font to avoid focus zoom; `autoFocus` on the add editor may not open the keypad on iOS, which only costs one extra tap).
4. Reorder is up/down only, as the spec allows; moving a Category far needs many taps.
5. The unused-delete confirm and hide confirm are inline in the editor, not a modal.
