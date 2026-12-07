# Task 1 review (tier 1) — App shell, storage, PWA

Reviewed: branch `worktree-agent-acc8e554b230ea0cc`, commit 559bc7b (base da8a9d9). Read-only review; no source changed.

## Verdict: PASS

Blocking findings: none. Advisory findings: 12 (all low or info; see below).

Every Task 1 checklist item and every Global Constraint that Task 1 touches was verified by me, either by command or by reading the code. The items I could not verify are in "Cannot verify from diff".

## Verification evidence (run by me, in the worktree)

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 0 | clean install from lockfile |
| `npm run build` (`tsc -b && vite build`) | 0 | `dist/sw.js` generated; plugin reports 15 precache entries (10 distinct URLs) |
| `npm test` | 0 | 9 files, 35 tests passed (vitest 5.1.2) |
| `npm run e2e` (build + Playwright chromium) | 0 | 1 passed: tab bar, SW scope `/monthly-ledger/`, manifest, offline reload, no foreign request |
| `npm run check:precache` | 0 | 10 dist files = 10 precache URLs; `index.html`, all JS, all CSS precached |
| `npm run check:urls` | 0 | only allowlisted, never-fetched string literals |
| my own `grep -rhoE "https?://..." dist/` | n/a | w3.org XML namespaces, `react.dev/errors/`, `tinyurl.com/y2uuvskb`, `bit.ly/2kdckMn`, `bit.ly/wb-precache`. These are library string literals that are not fetched, so they are accepted under the session ruling. No fetchable URL found. |
| Default Categories vs plan text, byte-level (script comparing plan lines to `DEFAULT_CATEGORIES`) | 0 | 14/14 exact match, including the ZWJ family emoji, 🛍️ variation selector and ๆ |
| GitHub releases API for the 5 actions in `deploy.yml` | n/a | latest tags checkout v7.0.1, setup-node v7.2.0, configure-pages v6.0.0, upload-pages-artifact v5.0.0, deploy-pages v5.0.1. The workflow's majors are current and exist. |

Extra runtime checks (headless Chromium at 390x844 against `vite preview`; scripts kept in the scratchpad):
- IndexedDB `monthly-ledger` has stores `categories`, `entries`, `meta`, with 14 Categories and one meta row. `firstUseAt` is unchanged after a reload.
- Cache Storage holds only `workbox-precache-v2-*` with the 10 static assets. No data is stored there.
- No request leaves the origin.
- Measured tap targets: buttons 324x44, tabs 130x56 (all >= 44 px).
- Simulated standalone with `navigator.standalone=true` and stubbed `StorageManager.persist/persisted`, over 3 real reloads:
  - `persist()` was called once in total.
  - `persisted()` was called on launches 2 and 3, and the Settings text flipped to "ไม่ถาวร" when it returned false.
  - The banner was hidden in standalone mode.
  - (My first attempt used same-URL `goto`, which does not reload. I redid it with `page.reload()`; the results above are from the redo.)
- `dist/sw.js` has no `importScripts`. Workbox is inlined. `skipWaiting()` runs only inside the `SKIP_WAITING` message handler. The vite-plugin-pwa prompt flow registers its reload-on-`controlling` listener only after the "waiting" prompt, so there is no auto-reload.
- `dist/index.html` has the base-prefixed icon links and the manifest link. The manifest has `start_url`, `scope` and `id` = `/monthly-ledger/`, `display` standalone, and the Thai names.
- Icons (512 and maskable viewed): white ฿€ on solid teal, centred, maskable glyph inside the safe zone. `file` reports "8-bit colormap", so there is no alpha channel.

## Spec compliance, by Global Constraint touched by Task 1

- Base path `/monthly-ledger/`: Vite `base`, manifest `start_url`/`scope`/`id`, SW scope (asserted in e2e). PASS.
- IndexedDB name `monthly-ledger`; no data in Cache Storage: PASS (checked at runtime).
- Thai UI: PASS. Placeholder screens and tab labels match the spec. `th-TH-u-ca-gregory` is not needed yet; there is no date formatting in Task 1.
- Default Categories, exact order, names and emoji: PASS (byte-level).
- Standalone formula `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`: `src/ui/standalone.ts` is exact. PASS.
- Non-blocking banner at top: in-flow, role=note, the app stays usable. The text covers how to add to the Home Screen and says that data entered in a Safari tab is not kept. Hidden in standalone. PASS.
- `persist()` once plus `persisted()` re-check each standalone startup, with the result stored and shown in Settings: PASS (see A1 and A2 for edge cases).
- Update prompt: exact text; `registration.update()` on launch and on visibilitychange to visible (unit-tested); reloads only on tap; Workbox bundled locally. PASS.
- Hash routing: `#/entries`, `#/summary`, `#/settings`. PASS.
- Safe-area insets: top on `.app`, bottom on the tab bar, left/right on `.screen`; `viewport-fit=cover`. PASS (A9).
- Tap targets >= 44 px: PASS (measured).
- App icon spec: PASS. 180/192/512 plus maskable PNGs are generated from one SVG.
- No runtime third-party requests: PASS (e2e plus my check).
- Task 1 file list and the Architecture file layout (section stubs `CategorySection`/`DataSection` return null; `SettingsScreen` only composes): PASS.
- Probe ("ทดสอบไฟล์"), judged against the brief:
  - Share: `canShare` is called for both `application/json` and `text/plain` files and the result is shown. `navigator.share({files})` is called synchronously in the tap handler.
  - Download: a Blob URL on an `<a download>` element is clicked.
  - Pick: `<input type=file>` shows name and size.
  - Persist: the stored persist result is shown.
  - Result: PASS, and the unit tests exercise each path.
- Deploy workflow: PASS on reading. Triggers are `main` and manual dispatch. Permissions `pages: write`, `id-token: write`. It runs `npm ci`, `npm test`, build and both checks, then `configure-pages`, `upload-pages-artifact` (path `dist`) and `deploy-pages` in a separate `github-pages` environment job. The `/monthly-ledger/` base is baked into the build.
- Thai README: install steps, "always open from the Home Screen icon", data never leaves the phone, and a Backup/Restore placeholder. PASS.

## Judgement of the worker's flags

- Optional `meta.persistRequested`: justified. Without it, "persist() once" and "persisted() re-check" cannot both be met without an extra store. It is a spec deviation in the data-model shape, so it must be documented for Task 6 (A3). Not blocking.
- Seeding in `src/db/schema.ts`: acceptable. The layout does not say where seeding lives, and this keeps `categories.ts` free for Task 5. The meta row is the seeded marker, written in the same transaction as the Categories. It is idempotent and concurrency-safe (tests plus my reload check).
- Thai copy: readable and correct. Notes are in A4 and A5. Not blocking.
- Deploy workflow untested: the action majors are verified current, and the flow is the standard Pages Actions flow. It has never run (A10). Task 2 covers the first run.

## Findings (all advisory)

| # | Severity | Confidence | Class | Finding |
|---|---|---|---|---|
| A1 | low | medium | advisory | `src/db/meta.ts:31-35`: on the first standalone startup, `persist()` runs and the function returns without calling `persisted()`. The spec says `persisted()` is re-checked on every standalone startup after the one-time request. The stored value is the `persist()` result, which is equivalent in practice. |
| A2 | low | medium | advisory | `src/db/meta.ts:30-40`: if `persist()` rejects, `persistRequested` stays false, so `persist()` is retried on every launch until it resolves. That is arguably more robust, but it differs from a strict "once". |
| A3 | low | high | advisory | `meta` has two extra fields beyond the plan's data model: `id: 'app'` (the Dexie primary key) and `persistRequested`. Task 6's Backup/Restore must exclude both. The plan's Architecture text does not mention them. Suggest adding a note to Task 6's dispatch. |
| A4 | low | low | advisory | Thai copy. (a) The banner quotes the iOS menu item as “เพิ่มไปยังหน้าจอโฮม”. I could not confirm that this is the exact iOS Thai label (cannot verify). (b) `StorageStatus` shows "พื้นที่จัดเก็บข้อมูล" as the heading and "พื้นที่จัดเก็บ: …" as the body, which is redundant. (c) The banner also shows on non-iOS browsers and mentions only Safari. |
| A5 | low | medium | advisory | `ProbeSection.tsx:76`: the persist row shows the stored value. In a browser tab it reads "false" with no hint that `persist()` was never requested. `ProbeSection.tsx:89-91`: the file input is not reset, so re-picking the same file does not fire `onChange`. |
| A6 | low | high | advisory | `src/main.tsx:10-12`: if `startup()` fails (IndexedDB blocked, private mode), the failure is only `console.error`. The UI renders anyway and Settings stays on "กำลังตรวจสอบ…" with no visible error. |
| A7 | low | medium | advisory | `src/db/schema.ts:95`: `crypto.randomUUID()` needs a secure context. It is fine on HTTPS Pages and on localhost, but a dev server opened over a LAN IP would fail seeding. |
| A8 | low | medium | advisory | `useServiceWorker.ts` and the real update path are only tested through mocks. `UpdatePrompt` mocks the hook, `watchForUpdates` is tested with a fake registration, and e2e does not cover a new SW version. I read the generated client and SW code and they do the right thing, but a real update is only checkable in Task 2/7 on the phone. |
| A9 | low | low | advisory | `src/index.css`: left/right safe-area padding is applied only to `.screen`, not the banner, update prompt or tab bar. Orientation is portrait-locked in the manifest, so the impact is negligible. |
| A10 | low | medium | advisory | `.github/workflows/deploy.yml` has never been run. It does not run Playwright (a documented choice). No `if`-guard keeps forks from failing on `configure-pages`. Task 2 must enable Pages with "GitHub Actions" before the first push. |
| A11 | info | high | advisory | The plugin lists 5 icon/manifest URLs twice in the precache array (harmless; 15 entries versus 10 distinct). `public/icon.svg` uses system fonts for ฿€. That only affects the browser-tab favicon; the PNGs are already rendered. Regenerating icons on another machine may change the glyph. |
| A12 | info | high | advisory | `npm audit` reports 4 moderate dev-only advisories (glob/minimatch via workbox-build). Production dependencies show 0. |

## Cannot verify from diff

- Behaviour on a real iPhone 13 in standalone mode: persist grant, update pickup, share/download/picker. That is what Task 2 is for.
- That the GitHub Actions workflow runs green on GitHub.
- That the iOS Thai "Add to Home Screen" label matches the banner text (A4a).
- The ฿€ glyph rendering on other machines, or on-device as a favicon.
- Real service-worker update flow (new version waiting, then tap).

## Risky spots for Tier 2

1. The persistence logic (`src/db/meta.ts`) and the extra meta fields (A1 to A3) carry over into Task 6's Backup/Restore design.
2. The SW update flow depends on vite-plugin-pwa internals (A8).
3. The first Pages deploy (Task 2): the Pages source must be set to "GitHub Actions" first.
