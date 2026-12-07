# Task 1 report — App shell, storage, PWA (tracer bullet)

Branch `worktree-agent-acc8e554b230ea0cc`. Status: DONE_WITH_CONCERNS (concerns at the end).

## Files created

- Tooling: `package.json`, `package-lock.json`, `tsconfig{,.app,.node}.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `pwa-assets.config.ts`, `index.html`
- DB (`src/db/`): `schema.ts` (types, `LedgerDB`, `DEFAULT_CATEGORIES`, `seedIfFirstLaunch`), `meta.ts` (`getMeta`, `initPersistence`, `startup`), `categories.ts` (`listCategories`), `entries.ts` (`countEntries`)
- UI: `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/ui/{TabBar,StandaloneBanner,UpdatePrompt,standalone}.ts(x)`, `src/ui/entries/EntriesScreen.tsx` (placeholder), `src/ui/summary/SummaryScreen.tsx` (placeholder), `src/ui/settings/{SettingsScreen,StorageStatus,ProbeSection}.tsx`, `src/ui/settings/{CategorySection,DataSection}.tsx` (empty stubs returning `null`)
- PWA: `src/pwa/swUpdate.ts`, `src/pwa/useServiceWorker.ts`
- Assets: `public/icon.svg`, generated `public/{pwa-192x192,pwa-512x512,maskable-icon-512x512,apple-touch-icon-180x180}.png`
- Checks: `scripts/check-precache.mjs`, `scripts/check-urls.mjs`, `e2e/offline.spec.ts`
- CI/docs: `.github/workflows/deploy.yml`, `README.md` (Thai)
- Tests (35, 9 files): `src/db/{schema,meta}.test.ts`, `src/pwa/swUpdate.test.ts`, `src/ui/{standalone.test.ts,StandaloneBanner.test.tsx,UpdatePrompt.test.tsx,TabBar.test.tsx}`, `src/ui/settings/{ProbeSection,SettingsScreen}.test.tsx`
- `.gitignore` was already present with `node_modules/`, `dist/` (plus `dev-dist/`, `test-results/`, `playwright-report/`); unchanged.

TDD: tests were written first and run once with all 9 files failing (modules not found), then the implementation was written. One test (probe share) needed a fix for jsdom's missing `Blob.text()` after the first green run.

## Commands run (clean state: `rm -rf node_modules dist` first)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | installed from committed lockfile |
| `npm run build` (`tsc -b && vite build`) | 0 | built; "precache 15 entries" by the plugin (see note 3), `dist/sw.js` generated |
| `npm test` (`vitest run`, vitest 5.1.2) | 0 | 9 files, 35 tests passed |
| `npm run e2e` (build + Playwright chromium + `vite preview`) | 0 | 1 passed |
| `npm run check:precache` | 0 | 10 dist files (excl. sw.js) = 10 distinct precache URLs; `index.html`, all JS, all CSS precached |
| `npm run check:urls` and `grep -rE "https?://" dist/` | 0 | 6 matching lines, all non-fetchable, see list below |
| `npm audit --omit=dev` | 0 | 0 production vulnerabilities |

## Checklist to evidence

- [x] `npm run build` and `npm test` pass: exit 0 / exit 0 above.
- [x] Fresh DB contains exactly the default Categories in order: `src/db/schema.test.ts` "fresh DB contains exactly the default categories in the specified order" asserts the 14 `[kind, icon, name]` tuples in order, `order` = 0..13, `hidden` false, unique ids.
- [x] Precache manifest lists `index.html` and every JS/CSS/icon asset: `scripts/check-precache.mjs` diffs every file in `dist/` against the `url:"..."` entries in `dist/sw.js` (both directions) and fails on mismatch. Result: 10/10 files, `index.html` true, all JS true, all CSS true.
- [x] `grep -rE "https?://" dist/` only non-runtime strings: see the match list. `scripts/check-urls.mjs` enforces an explicit allowlist and fails on anything else.
- [x] Playwright against `vite preview` at `/monthly-ledger/`: `e2e/offline.spec.ts` loads the page, asserts the tab bar and its three Thai tabs, waits for `navigator.serviceWorker.ready` (scope asserted equal to `http://localhost:4173/monthly-ledger/`) and for the page to be controlled, checks the manifest (name, short_name, start_url, scope, display), calls `context.setOffline(true)`, reloads, asserts the tab bar again, opens Settings offline (probe heading visible, IndexedDB `monthly-ledger` exists), and asserts no request left the app origin.
- [x] Standalone banner shows when not standalone / hides when `display-mode: standalone` matches: `src/ui/StandaloneBanner.test.tsx` (mocked `matchMedia`); `src/ui/standalone.test.ts` also covers `navigator.standalone === true` and `false`.
- [x] `firstUseAt` set exactly once, seeding idempotent across reloads: `schema.test.ts` "sets firstUseAt exactly once and is idempotent across reloads" (second `LedgerDB` on the same DB name with a later clock leaves `firstUseAt` and Categories unchanged, returns false) plus a concurrency test (3 simultaneous calls give 14 Categories, 1 meta row).
- [x] Deploy workflow and Thai README: `.github/workflows/deploy.yml` (push to `main` + manual dispatch; `npm ci`, `npm test`, `npm run build`, precache and URL checks, then `configure-pages` / `upload-pages-artifact` / `deploy-pages`). `README.md` in Thai covers Safari, Share, Add to Home Screen, always open from the icon, data never leaves the phone; Backup/Restore section left as a placeholder line for Task 6.

Other Task 1 requirements:
- Manifest: name "รายรับรายจ่าย", short_name "รายรับจ่าย", `display: standalone`, `start_url`/`scope`/`id` = `/monthly-ledger/`, icons 192, 512, 180 (apple-touch) and 512 maskable; `index.html` has `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `apple-touch-icon`. Icon PNGs are palette PNGs with no alpha channel (`file` output "8-bit colormap"); visually checked: white "฿€" on #0F766E, maskable has 20% padding.
- Update prompt: `registerType: 'prompt'`; `watchForUpdates` calls `registration.update()` on launch and on `visibilitychange` to visible (`src/pwa/swUpdate.test.ts`); the exact text "มีเวอร์ชันใหม่ — แตะเพื่อโหลดใหม่" is a button that only reloads on tap (`UpdatePrompt.test.tsx` asserts no update before click). Workbox runtime is inlined into `dist/sw.js` (`inlineWorkboxRuntime: true`, no `importScripts`).
- `persist()`: `src/db/meta.test.ts` (6 tests): not called when not standalone; called once in standalone and result stored; denial stored as false; not called again on later startups while `persisted()` is re-checked and stored; missing Storage API and rejection tolerated. Settings shows the state (`SettingsScreen.test.tsx`).
- Probe ("ทดสอบไฟล์"): share sample JSON via `navigator.share({files})` showing `canShare` (for `application/json` and for `text/plain`), `<a download>` Blob download, `<input type=file>` showing name and size, and the persist() result. `ProbeSection.test.tsx` (7 tests).
- Routing: hash routes `#/entries`, `#/summary`, `#/settings` (`TabBar.test.tsx`).
- Layout: checked a 390x844 screenshot of Settings; safe-area padding, 44px+ targets (tab 56px, buttons 44px).

## URL grep matches (`grep -rE "https?://" dist/`, 6 lines)

- `dist/assets/index-*.js` (4 lines, bundled libraries; none is fetched, all are string literals):
  - `http://www.w3.org/2000/svg`, `http://www.w3.org/1999/xlink`, `http://www.w3.org/1998/Math/MathML`, `http://www.w3.org/XML/1998/namespace`: XML namespace identifiers used by React DOM when creating SVG/MathML nodes; never requested.
  - `https://react.dev/errors/`: React production error-decoder URL, only concatenated into a thrown Error message.
  - `https://tinyurl.com/y2uuvskb`: Dexie "MissingAPI" error message text.
  - `http://bit.ly/2kdckMn`: Dexie "PrematureCommit" error message text.
- `dist/sw.js` (1 line): `https://bit.ly/wb-precache`: Workbox `console.warn` text about revision-less precache entries.
- `dist/icon.svg` (1 line): `http://www.w3.org/2000/svg` xmlns attribute.

No match is a request target. The e2e test also asserts zero requests to a foreign origin.

## Decisions not stated in the spec

1. **`meta` is a single-row table keyed `id: 'app'`** (Dexie needs a primary key). The row also has an optional `persistRequested: boolean` field, added so persist() is requested once ever while `persisted()` is re-checked each standalone startup (spec: "one-time persist() request"). It is not in the Backup shape; Task 6 should ignore it on export/restore (spec says `persisted` is left as-is on Restore; treat `persistRequested` the same).
2. **Seeding lives in `src/db/schema.ts`** (`seedIfFirstLaunch`, `DEFAULT_CATEGORIES`), not `categories.ts`, so Task 5 owns `categories.ts` without conflict. The meta row's existence is the "seeded" marker, in one transaction with the Category inserts. Consequence: a user who deletes every Category is never re-seeded.
3. `Category.order` is global across kinds (Income 0-2, Expense 3-13). IDs are `crypto.randomUUID()` strings. Entry indexes: `id, date, categoryId, [currency+date], createdAt`; Category indexes: `id, kind, order`.
4. Thai copy I wrote because the spec gives none (needs owner review): the standalone banner text, tab labels' icons (📒 📊 ⚙️), the "พื้นที่จัดเก็บ: ถาวร / ไม่ถาวร" Settings text, all probe labels/results ("แชร์ไฟล์ตัวอย่าง", "ดาวน์โหลดไฟล์ตัวอย่าง", "เลือกไฟล์", result strings). Spec-given strings (tab names, app names, update prompt, "ทดสอบไฟล์") are verbatim.
5. Persist is attempted only in standalone mode (spec) and the app shell waits for `startup()` (seed + persist) before first render.
6. Dependency versions: Vite 7.3, `@vitejs/plugin-react` 5, TypeScript 5.9, Vitest 5.1, jsdom 26, `vite-plugin-pwa` 2.0, `@vite-pwa/assets-generator` 2.0, Playwright 1.65, React 19.3, Dexie 4.4. Vitest 5 was chosen over 3 because Vitest 3's `tinypool` carried critical dev-only advisories. `@testing-library/jest-dom` is not used (its latest major conflicts with Vitest 3's peer range; plain assertions are enough).
7. Workflow uses Node 24 and the latest action majors found via the GitHub API on 2026-12-07 (`checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`). The workflow runs unit tests, build and the two dist checks; it does not run Playwright (kept out so a browser-install hiccup cannot block a deploy). `npm run e2e` is local.
8. `navigateFallback` set to `index.html`; `clientsClaim: true` so the first install controls the page without a reload. New versions still wait for the tap (no `skipWaiting` until the prompt sends it).

## Concerns / for the reviewer

1. The icon glyph ฿€ is rendered from system fonts when `npm run icons` runs (this Mac). The committed PNGs look right, but regenerating on another machine may pick a different font. The SVG is the favicon too, so on-device it renders with the viewer's font.
2. vite-plugin-pwa lists the five icon/manifest files twice in the precache array (once from the glob, once via its public-asset entries, identical revisions), hence the plugin's "15 entries" versus 10 distinct URLs. Harmless; the check script compares distinct URLs.
3. `npm audit` still reports 4 moderate dev-only advisories (`glob`/`minimatch` via workbox-build, build-time only). Production dependencies: 0 vulnerabilities. Fixing needs a vite-plugin-pwa downgrade, which I did not do.
4. The service worker was only exercised in headless Chromium. iOS standalone behaviour (update pickup, persist grant, file share/download/picker) is exactly what the probe and Task 2 are for.
5. No git remote was added and nothing was pushed.
6. Vitest prints a performance hint about jsdom being created per file (cosmetic).
