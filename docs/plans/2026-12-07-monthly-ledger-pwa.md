# Monthly Ledger PWA — v1

## Goal

A Thai-language, offline-first web app the owner installs on their iPhone 13 Home Screen to record daily Income and Expense Entries in EUR and THB, see a Monthly Summary per Currency, and keep a Backup — ready to use by **2026-12-24**, for real use starting **2027-01-01**.

Vocabulary: see `GLOSSARY.md`. Decisions: ADR-0001 (on-device only storage), ADR-0002 (per-currency totals, no conversion). Platform facts: `docs/research/2026-12-07-ios-pwa-local-storage.md`.

## Deliverable format

Code in this repo (`~/Projects/monthly-ledger`), deployed as a static site to GitHub Pages at `https://<owner-github-username>.github.io/monthly-ledger/` from a **public** repo named `monthly-ledger`.

## Architecture

- **Stack:** React + TypeScript + Vite; Dexie (IndexedDB) for storage; `vite-plugin-pwa` (Workbox) for manifest + service worker; charts hand-drawn as SVG (no chart library); Vitest + Testing Library + `fake-indexeddb` for tests.
- **No backend, no network calls at runtime** other than loading the app's own static files (ADR-0001). No analytics, fonts from CDNs, or third-party requests.
- **Layers:**
  - `src/domain/` — pure functions, no React/Dexie: money parsing/formatting, Month boundaries, Monthly Summary aggregation, CSV and Backup serialisation/validation. All unit-tested.
  - `src/db/` — Dexie schema (`entries`, `categories`, `meta`), seeding of default Categories, repository functions.
  - `src/ui/` — screens and components.
- **Data model (v1 schema):**
  - `Entry { id, kind: 'income'|'expense', amountMinor: integer > 0, currency: 'EUR'|'THB', categoryId, date: 'YYYY-MM-DD' (local), note?: string, createdAt, updatedAt }`
  - `Category { id, kind: 'income'|'expense', name, icon (one emoji), hidden: boolean, order }`
  - `meta { lastCurrency?, lastBackupAt?, firstUseAt, persisted: boolean }` — `firstUseAt` is set by first-launch seeding; `persisted` is re-checked via `navigator.storage.persisted()` on every standalone startup (after the one-time `persist()` request) and is never taken from a Backup.
- **File layout (to keep parallel tasks 4/5/6 conflict-free):** `src/db/{schema,entries,categories,meta}.ts`; Settings screen `src/ui/settings/SettingsScreen.tsx` only composes section files `StorageStatus.tsx`, `ProbeSection.tsx`, `CategorySection.tsx`, `DataSection.tsx` — Task 5 owns `CategorySection` + `src/db/categories.ts`, Task 6 owns `DataSection` + `ProbeSection` removal + `src/domain/backup*.ts`/`csv*.ts`, Task 4 owns `src/ui/summary/`. Task 1 creates all of these files (sections as empty stubs).
- **Navigation:** bottom tab bar — **รายการ** (Entries) · **สรุป** (Summary) · **ตั้งค่า** (Settings); floating **＋** button on the Entries tab.

## Global Constraints

- Base path is exactly `/monthly-ledger/` (Vite `base`, manifest `start_url` and `scope`, service-worker scope).
- UI text is Thai only. Years are Gregorian (ค.ศ.), e.g. "มกราคม 2027" — never Buddhist era: format with `th-TH-u-ca-gregory` (plain `th-TH` gives พ.ศ.). The native date picker follows the phone's calendar setting and is an accepted exception; the chosen date is always displayed next to it in our own ค.ศ. format.
- Currencies are exactly `EUR` and `THB`. Display: `€1,234.56` and `฿1,234.56` (thousands separators, always 2 decimals); negative balance `-€1,234.56`.
- Amounts are stored as integer minor units (cents / satang). Input accepts both `.` and `,` as the decimal separator (iOS keypad in a comma-decimal region shows only `,`); rejects thousands separators, more than 2 decimals, and values ≤ 0.
- "Today" and all local dates are computed from local date parts, never `toISOString()` (which is wrong between 00:00 and 07:00 in Bangkok).
- Totals in different Currencies are never added together anywhere (ADR-0002).
- A Month is a calendar month in the device's local time. An Entry's `date` is a local `YYYY-MM-DD` string and is never shifted by timezone conversion.
- New-Entry defaults: kind = Expense; currency = currency of the most recently saved Entry (`meta.lastCurrency`), **EUR** when no Entry has ever been saved; date = today.
- Default Categories, seeded on first launch in this order, with emoji icons:
  - Income: 💼 เงินเดือน, 💻 ฟรีแลนซ์/งานเสริม, 💰 รายได้อื่น
  - Expense: 🍜 อาหาร, 🛒 ของใช้/ซูเปอร์มาร์เก็ต, 🏠 ที่พัก/ค่าเช่า, 💡 บิล/ค่าน้ำไฟเน็ต, 🚆 เดินทาง, 💊 สุขภาพ, 🛍️ ช้อปปิ้ง, 🎬 บันเทิง, 👨‍👩‍👧 ส่งเงินครอบครัว, 🏦 ค่าธรรมเนียม, 📦 อื่นๆ
- Category icon pick-set (fixed, 30 emoji, includes all defaults): 💼 💻 💰 🎁 📈 🍜 ☕ 🛒 🏠 💡 📱 🚆 ✈️ ⛽ 💊 🏋️ 🛍️ 👕 🎬 🎮 📚 🎓 👨‍👩‍👧 🐾 🏦 🧾 🔧 💇 🎉 📦
- App icon: white "฿€" glyph centred on a solid teal (#0F766E) square, no transparency; generate 180/192/512 PNGs (+ maskable) from one SVG with `@vite-pwa/assets-generator`.
- Deleting a Category that has Entries hides it (not offered for new Entries; existing Entries and past Summaries unchanged). A Category with no Entries is deleted outright.
- Restore **replaces all** data, only after a confirmation dialog that states the number of Entries in the file. An invalid or foreign file is rejected with a Thai error message and leaves existing data untouched. On Restore, `lastCurrency` and `firstUseAt` come from the file, `lastBackupAt` is set to the file's `exportedAt`, and `persisted` is left as-is.
- Backup reminder banner appears when `lastBackupAt` (or `firstUseAt` if never backed up) is more than 30 days ago and at least one Entry exists; it disappears after a successful Backup.
- CSV Export: UTF-8 with BOM, columns `date,kind,amount,currency,category,note`, amount as a plain decimal (`1234.56`), one row per Entry, all Entries.
- Every screen works with the device offline after the first load.
- The app is used only as the installed Home Screen web app (its storage is separate from Safari's — research §3). Standalone = `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`. When not standalone, a non-blocking Thai banner at the top explains how to add it to the Home Screen and that data entered in a Safari tab is not kept in the installed app; the app stays usable.
- On startup in standalone mode, call `navigator.storage.persist()` once and store the result; Settings shows whether storage is persistent.
- IndexedDB database name is `monthly-ledger` (the `github.io` origin is shared with the owner's other Pages sites). Data is never stored in Cache Storage.
- Routing uses hash routes or none (no server rewrites on Pages).
- Service-worker updates: call `registration.update()` on launch and on `visibilitychange` to visible; when a new version is waiting, the app shows "มีเวอร์ชันใหม่ — แตะเพื่อโหลดใหม่"; it never reloads on its own. Workbox runtime is bundled locally (no CDN `importScripts`).
- Within a day, Entries are listed newest `createdAt` first. A Month with no Entries shows "ยังไม่มีรายการในเดือนนี้" with a hint to tap ＋.
- The GitHub token is requested from the owner via the secret card each time a push is needed, used only for that command, and never written to the repo, git config, or any file that persists.
- Layout targets iPhone 13 (390×844 CSS px), respects safe-area insets, and is usable one-handed; tap targets ≥ 44 px.

## Assurance and Budget

- Profile: standard
- Risk: medium — personal app, no auth/payments/server; but data lives only on one device, so Backup/Restore correctness is the main loss risk (Task 6 is gated as high). Deploys are external side effects done with the owner present (Tasks 2 and 7). Export/import behaviour on iOS standalone is unconfirmed by primary sources, so it is probed on the device early (Task 2) before Backup is built.
- Automatic fix rounds per task: 2
- Maximum subagent runs: 26
- Milestones: Task 1 done and Task 2 (owner on phone) by **2026-12-10**; Tasks 3–6 merged by **2026-12-17**; Task 7 by **2026-12-20**; buffer to 2026-12-24.
- Concurrency: fill only live harness slots
- Usage checkpoints: before execute, after each frontier wave, before final gate

## Pre-execute setup (execute session, before Task 1)

`git init` in `~/Projects/monthly-ledger`, commit the existing docs as the initial commit, so tasks can run in worktrees.

## Tasks

### Task 1 — App shell, storage, PWA (tracer bullet)

Scaffold Vite + React + TS at the repo root. Dexie database with the v1 schema and default-Category seeding. Bottom tab bar with three placeholder screens (Thai labels). `vite-plugin-pwa` manifest (Thai name "รายรับรายจ่าย", short name "รายรับจ่าย", standalone display, icons 180/192/512 incl. `apple-touch-icon`) and service worker precaching all assets. Standalone-mode notice, `persist()` call, and update prompt per Global Constraints. Vitest configured with `fake-indexeddb`.

**File I/O probe** (temporary, removed in Task 6): a Settings section "ทดสอบไฟล์" with three buttons — share a small sample JSON file via `navigator.share({files})` (show `navigator.canShare` result), download the same file via `<a download>` Blob, and pick a file via `<input type="file">` and show its name + size. It also shows the `persist()` result. Purpose: confirm on the owner's iPhone 13 which mechanisms work in the installed app before Task 6 builds Backup on them (research open items 1–4).

Files: `package.json`, `vite.config.ts`, `index.html` (with `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `apple-touch-icon`), `src/main.tsx`, `src/App.tsx`, `src/db/{schema,entries,categories,meta}.ts`, `src/ui/TabBar.tsx`, `src/ui/StandaloneBanner.tsx`, `src/ui/UpdatePrompt.tsx`, `src/ui/settings/*` (per Architecture file layout), `public/icon.svg` + generated icons, `.github/workflows/deploy.yml`, `README.md`, `src/**/*.test.ts(x)`.

- [ ] `npm run build` and `npm test` pass
- [ ] Fresh DB contains exactly the default Categories in the specified order
- [ ] Build output: service-worker precache manifest lists `index.html` and every JS/CSS/icon asset; `grep -rE "https?://" dist/` finds nothing except inside the manifest/README text (no runtime third-party URLs)
- [ ] Playwright script against `vite preview` at `/monthly-ledger/`: page loads, tab bar visible, then context goes offline and a reload still renders the tab bar
- [ ] Standalone banner shows when not standalone and hides when `display-mode: standalone` matches (unit test with mocked `matchMedia`)
- [ ] `firstUseAt` set exactly once on first launch; seeding is idempotent across reloads
- [ ] Includes the GitHub Actions workflow `.github/workflows/deploy.yml` that builds and deploys to Pages on push to `main`, and a Thai `README.md` (install on iPhone: Safari → Share → Add to Home Screen; always open from the Home Screen icon; data never leaves the phone). Backup/Restore README section is added in Task 6.

### Task 2 — First deploy + device probe with the owner

Owner creates an empty **public** repo `monthly-ledger` on GitHub. Session requests the token via the secret card (fine-grained, that repo only: Contents, Pages, Workflows, Actions read/write), **first enables Pages with source "GitHub Actions"** (API `build_type: workflow`), then pushes `main`, and confirms the deploy run succeeded and the site serves over HTTPS (if the first run failed, re-run it or push an empty commit). Then the owner installs the app on the iPhone 13 and runs the File I/O probe; the session records the results under "Device probe results" in this plan **and rewrites Task 6's mechanism sentence** with the concrete result (e.g. "share as `application/json`" / "share as `text/plain` named `.json`" / "`<a download>` only"; file-picker behaviour after backgrounding), so the Task 6 worker sees it. If neither export path saves to Files, stop and bring the options back to the owner before Task 6.

- [ ] `https://<owner>.github.io/monthly-ledger/` loads over HTTPS; manifest and service worker have scope `/monthly-ledger/`
- [ ] App installs to the Home Screen and opens standalone
- [ ] Probe results recorded in this plan
- [ ] Token absent: `git log -p --all | grep -c github_pat_` = 0, `git config --list` shows no token, `grep -r github_pat_ .` finds nothing
- [ ] On the phone: airplane mode → installed app still opens

### Task 3 — Entries: add, edit, delete, month list (tracer bullet through domain → db → UI)

Domain: money parse/format, Month boundaries, per-Currency totals. Entries tab: month header with ‹ › arrows and horizontal swipe; totals card showing Income / Expense / balance for each Currency that has Entries in that Month (both if both); Entries grouped by day (newest first) showing category icon, name, note, signed amount; tap opens edit. Entries tab opens on the current Month; empty Month per Global Constraints. **＋** opens the Entry form: kind toggle (default Expense), amount field opening the decimal keypad (`inputmode="decimal"`), currency toggle (default per Global Constraints), Category grid of emoji buttons filtered by kind and excluding hidden ones, date (default today, any date allowed, shown in ค.ศ.), optional note, Save. Edit form adds Delete with confirmation; when editing an Entry whose Category is hidden, that Category is still shown and selected.

iOS keyboard rules (needed for the 3-action criterion): the form sheet is always mounted (hidden when closed) and the ＋ tap handler calls `amountInput.focus()` synchronously so the keypad opens; the Category grid sits **above** the amount field so it stays visible with the keypad open at 390×844; tapping a Category does not require dismissing the keyboard; Save is reachable with the keypad open.

- [ ] Recording an Expense takes, after tapping ＋: type amount → tap Category → Save (3 actions), no other field required; component test asserts the amount input is focused synchronously within the ＋ click handler
- [ ] Unit tests: parsing (`"12.5"`→1250, `"12,50"`→1250, `"1,234.50"` rejected, >2 decimals rejected, 0/negative rejected), formatting (`€1,234.56`, `฿1,234.56`, `-€5.00`), Month label "มกราคม 2027" (Gregorian), `todayLocal()` correct at 00:30 with `TZ=Asia/Bangkok` and `TZ=Europe/Lisbon`, per-Currency totals never mixed
- [ ] Component test: add → appears under the right day; edit amount → totals update; delete → gone
- [ ] Currency default follows the last saved Entry; EUR on first ever Entry

### Task 4 — Summary tab

Month selector (same behaviour as Entries tab). EUR | THB toggle, defaulting to `meta.lastCurrency` (EUR if none). For the selected Month and Currency: Income / Expense / balance figures; SVG donut of Expense by Category with legend (name, amount, %); SVG bar chart of the last 6 Months' Income vs Expense for that Currency. Empty state in Thai when the Month has no Entries in that Currency.

- [ ] Unit tests for the aggregation feeding both charts (including a Month with zero Entries and a hidden Category)
- [ ] Toggling currency never shows a mixed-currency number
- [ ] Playwright screenshot at 390×844 of the Summary with sample data saved to `docs/plans/reports/2026-12-07-monthly-ledger-pwa/summary-390.png` for the Task 7 review

### Task 5 — Settings: Category management

List Categories grouped by kind; add (name + pick from a fixed icon set), rename, change icon, reorder (up/down is sufficient), delete per the hide-vs-delete rule; hidden Categories listed in a collapsed section with "แสดงอีกครั้ง" (unhide).

- [ ] Deleting a used Category hides it; past Summaries unchanged; it no longer appears in the Entry form
- [ ] Deleting an unused Category removes it
- [ ] Category names unique per kind (duplicate rejected with Thai message)
- [ ] Component test per operation: add, rename, change icon, reorder, unhide

### Task 6 — Backup, Restore, CSV Export, reminder

Settings section "ข้อมูล": **สำรองข้อมูล** creates a JSON Backup `{ app: "monthly-ledger", schemaVersion: 1, exportedAt, entries, categories, meta }` named `monthly-ledger-backup-YYYY-MM-DD.json` and hands it to the owner using **this mechanism (confirmed by the Task 2 device probe — see "Device probe results"): `navigator.share({ files: [file] })` with a `File` of type `application/json` named `monthly-ledger-backup-YYYY-MM-DD.json`, with no `title` or `text` fields (they add a stray message in some targets); if `navigator.canShare({ files })` is false for `application/json`, use the same file typed `text/plain` (keep the `.json` name); only if file sharing is unsupported, fall back to `<a download>` (on iOS this opens a preview the owner can share from)** — the share call happens inside the tap handler with the Blob built synchronously. A share that rejects with `AbortError` (owner cancelled) is not an error message and does not set `lastBackupAt`. The Restore file picker is `<input type="file">` **without an `accept` attribute** (the probe proved this path; an `accept` filter risks greying out the file on iOS) — validation rejects non-Backup files instead. Exclude Task 1's extra meta fields `id` and `persistRequested` from the Backup's `meta`, and leave them untouched on Restore. Set `lastBackupAt` only when share resolves successfully; on the download path ask "บันทึกไฟล์สำเร็จหรือไม่?" and set it only on "ใช่". Remove `ProbeSection` and its import. Add a Thai Backup/Restore section to `README.md`. **กู้คืนข้อมูล** opens a file picker, validates the file fully, shows the confirmation dialog with Entry count, then replaces all data in one transaction. **ส่งออก CSV** produces `monthly-ledger-YYYY-MM-DD.csv` per Global Constraints the same way.

Backup validation (all must pass, else reject): `app === "monthly-ledger"`, `schemaVersion === 1`; ids unique; every Entry has `kind` ∈ {income, expense}, `currency` ∈ {EUR, THB}, `amountMinor` a positive safe integer, `date` matching `^\d{4}-\d{2}-\d{2}$` and a real calendar date, and a `categoryId` that exists in `categories` with the same `kind`; every Category has a non-empty name and `kind` in the enum. Reminder banner on the Entries tab per Global Constraints, with a button that runs Backup. Settings also shows "สำรองล่าสุด: <date>" or "ยังไม่เคยสำรอง".

- [ ] Round-trip test: seed data → Backup → wipe → Restore → `entries` and `categories` (including ids) deep-equal the original; meta follows the Restore rule in Global Constraints
- [ ] Invalid JSON, wrong `app`, unknown `schemaVersion`, or malformed Entry → rejected, existing data unchanged (test each)
- [ ] Restore is atomic: a failure midway leaves the old data intact (test)
- [ ] CSV test: BOM present, Thai text intact, note containing comma/quote/newline correctly escaped
- [ ] Reminder logic unit-tested at 29/30/31 days, with and without prior Backup

### Task 7 — Final deploy + on-device acceptance with the owner

Session pushes `main` (token via secret card), confirms the Pages deploy, then walks the owner through the Acceptance Criteria on their iPhone 13: update prompt picks up the new version, 3-action Expense entry, airplane-mode test, Backup to Files, Restore, CSV in Numbers/Excel. Session reviews the Task 4 Summary screenshot. Network check: open the deployed URL in a desktop browser with dev tools and confirm every request goes to the app's own origin/path. Any defect becomes a fix dispatch to `mew-worker`. Target: done by 2026-12-24.

## Device probe results

Recorded 2026-12-08, owner's iPhone 13, app opened from the Home Screen icon (standalone, full-screen). Deployed build `https://pearyoxy.github.io/monthly-ledger/`.

- **Install / standalone:** installs from Safari, opens full-screen with the teal ฿€ icon. Home Screen label "Monthly-led…" was typed by the owner in the Add to Home Screen dialog (not a defect; the page sets `apple-mobile-web-app-title` = "รายรับจ่าย").
- **Offline:** airplane mode → app swiped closed → reopened from icon: opens and works.
- **Storage:** `persist()` / `persisted()` = **true**.
- **Share with files** (`navigator.share({ files: [File(application/json)], title })`): share sheet opens; **Save to Files → iCloud Drive works**, file keeps the `.json` name (`monthly-ledger-probe.json`, 119 B); sharing to LINE also works. Passing `title` made LINE post an extra text message with the file name — omit `title`/`text` for Backup.
- **`canShare({files})`:** `application/json` **true**, `text/plain` **true**. After Save to Files the `share()` promise **resolves** ("share resolved") — so `lastBackupAt` can be set on resolve.
- **`<a download>` Blob:** does not save directly; iOS opens a full-screen preview of the JSON with a share button (from there the owner can still save to Files). Workable fallback only.
- **`<input type="file">` (no `accept`):** iOS shows a menu Photo Library / Take Photo / **Choose File**; Choose File → iCloud Drive → the `.json` file is selectable and the app shows the correct name and size (119 bytes). Still works after switching to another app and back.
- **Files app:** tapping the `.json` file in Files only previews it (a web app cannot be a file handler) — expected; Restore always starts from the in-app button.


## Execution Directive

| # | Task | Agent | Mode | Blocked by | Review gates |
|---|------|-------|------|-----------|--------------|
| 1 | App shell, storage, PWA, file I/O probe, deploy workflow | mew-worker | subagent | — | build+test, code review |
| 2 | First deploy + device probe with owner | (session model) | inline | 1 | owner confirms URL + install; probe results recorded |
| 3 | Entries add/edit/delete + month list | mew-worker | subagent | 1 | build+test, code review |
| 4 | Summary tab | mew-worker | subagent | 3 | build+test, code review |
| 5 | Settings: Category management | mew-worker | subagent | 3 | build+test, code review |
| 6 | Backup / Restore / CSV / reminder | mew-worker-heavy | subagent | 2, 3 | build+test, code review, whole-branch review |
| 7 | Final deploy + on-device acceptance | (session model) | inline | 4, 5, 6 | owner walkthrough vs Acceptance Criteria |

Task 6's dispatch must use Task 6's section as rewritten by Task 2. Task 2 is inline because it is owner-interactive (repo creation, token, phone) and only runs git push + Pages setup; it writes no production code.

## Acceptance Criteria

- [x] App installs from Safari to the iPhone 13 Home Screen and opens full-screen with its own icon and Thai name
- [x] Opened in a Safari tab instead, the app shows the Thai "add to Home Screen" notice
- [x] With airplane mode on, the installed app opens, records an Entry, and shows the Summary
- [x] An Expense can be recorded with 3 actions (amount → Category → Save)
- [x] Entries can be edited and deleted; Month totals update immediately
- [x] Entries tab shows the current Month by default, with Income / Expense / balance per Currency, and navigates to previous/next Months
- [x] Summary tab shows, per selected Currency, the Expense-by-Category donut and the 6-Month Income-vs-Expense bars; no figure ever mixes EUR and THB
- [x] All UI text is Thai; years are shown in ค.ศ.; amounts show as `€1,234.56` / `฿1,234.56`
- [x] Default Categories match the agreed list; Categories can be added, renamed, re-iconed, reordered, hidden/deleted per the rule
- [x] Backup saves a file to the Files app / iCloud Drive from the installed app; Restore from that file on the same phone reproduces all data exactly
- [x] An invalid Restore file is rejected and leaves data untouched
- [x] CSV Export opens in Excel/Numbers with Thai text intact
- [x] Backup reminder appears after 30 days without a Backup and disappears after one
- [x] No network request is made at runtime other than the app's own files (checked in browser dev tools)
- [x] All automated tests pass; live at the GitHub Pages URL by **2026-12-24**

## Out of scope

- Budgets per Category and recurring Entries — agreed for a later round.
- Multiple wallets/accounts, transfers, credit-card statements — ADR-0001 scope keeps v1 simple.
- Bank statement import, slip OCR, LINE entry — manual entry only in v1.
- Currency conversion or combined totals — ADR-0002.
- Cloud sync, login, multi-user, app PIN — ADR-0001; phone lock is sufficient.
- English UI, Buddhist-era years — Thai UI with ค.ศ. agreed.
- Importing past data — app starts empty on 2027-01-01.

## Status
interviewed 2026-12-07 | approved: 2026-12-07 | executed: 2026-12-08 | delivered: 2026-12-08 — live at https://pearyoxy.github.io/monthly-ledger/ (commit 3e75267); owner accepted all on-device checks 1–12 on iPhone 13
