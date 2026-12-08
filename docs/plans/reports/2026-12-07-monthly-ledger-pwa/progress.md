# Progress ledger — docs/plans/2026-12-07-monthly-ledger-pwa.md

- Profile: standard | Risk: medium (Task 6 gated high) | Fix rounds/task: 2 | Max subagent runs: 26
- Usage baseline: not exposed by harness; subagent runs counted below.
- Setup: git init, initial commit 3d57cd4 (docs only).

## Rulings
- Ruling: Task 1 `grep -rE "https?://" dist/` — URL string literals inside bundled library code that are never requested (React error-decoder links, SVG/XML namespace URIs like http://www.w3.org/2000/svg, manifest `id`) are acceptable; worker lists every match with a justification — the criterion's intent is "no runtime third-party requests" — cost if wrong: an unnoticed request, caught by Task 7 dev-tools network check.
- Ruling: Implementers run in Agent worktrees; session merges each reviewed branch into `main` with a fast-forward or merge commit — keeps `main` reviewed-only — cost if wrong: merge conflicts between wave-3 tasks (4/5/6 own disjoint files per Architecture).

## Runs
| # | Run | Result |
|---|-----|--------|
| 1 | Task 1 mew-worker (worktree, 559bc7b) | DONE_WITH_CONCERNS — build/test/e2e/checks exit 0; flags: meta.persistRequested added, Thai copy needs owner review, npm audit 4 moderate dev-only |
| 2 | Task 1 mew-reviewer | PASS, 0 blocking, 12 advisory (A3: meta.persistRequested + meta.id must be excluded from Backup/Restore — carry into Task 6 dispatch). Merged to main. |
| — | Checkpoint after wave 1: 2 subagent runs used of 26 | |
| 3 | Task 3 mew-worker (d7b3db1) | DONE_WITH_CONCERNS — build/test/test:tz/e2e exit 0; flags: keypad layout only Chromium-checked, Save in sheet header, Thai copy for owner review |
- Ruling: Task 3 `lastCurrency` also updates on saving an edit — "most recently saved Entry" covers edits — cost if wrong: default currency flips after editing an old Entry; trivial to change.
- Ruling: Saving an Entry dated in another Month does not auto-navigate — not in spec — cost if wrong: minor UX, revisit in Task 7 walkthrough.
| 4 | Task 3 mew-reviewer | PASS, 0 blocking, 10 advisory (F1 tooLarge error text mentions thousands separators EntryForm.tsx:12-13; F2 openNew before live queries resolve → EUR default/empty grid; F5 background not inert under sheet) — for Tier 2 / Task 7 fix dispatch. Merged. |
| — | Checkpoint after wave 2: 4 subagent runs used of 26 | |
| 5 | Task 4 mew-worker (ba3426c) | DONE — build/test/tz/e2e exit 0; touched TabBar.test.tsx assertion; screenshot committed |
| 6 | Task 5 mew-worker (6060ec8) | DONE_WITH_CONCERNS — build/test/tz/e2e exit 0; no shared files; past-Summary check deferred to post-merge |
- Ruling: Task 5 name uniqueness compares trimmed, case-insensitive; empty names rejected — 'unique' is otherwise unspecified — cost if wrong: owner can't have 'Food'/'food' both; negligible.
- Ruling: Task 4 empty state replaces figures, donut and 6-Month bars when the selected Month has no Entries in that Currency — literal spec — cost if wrong: owner loses bar history on an empty Month; revisit at Task 7.
| 7 | Task 4 mew-reviewer | PASS, 0 blocking, 6 advisory (A1: SummaryScreen mixed-currency test misses headline figures — Playwright covers; empty-state flash; bar values hover-only; src/db/summary.ts outside stated ownership). Merged. |
- Ruling: Task 5 allows hiding\/deleting the last visible Category of a kind — owner can unhide; spec silent — cost if wrong: Entry form shows no Category until unhidden.
- Ruling: new Category requires an explicit icon choice — spec silent — cost if wrong: one extra tap.
| 8 | Task 5 mew-reviewer | PASS, 0 blocking, 6 advisory (unhide/move lack error handling CategorySection.tsx:74; no name-length limit; duplicate vs hidden Category message; unsaved row edits dropped). Merged. |
| — | Merged main (Tasks 1,3,4,5): npm ci 0, build 0, vitest 188 passed \/ 7 skipped (TZ-guarded). Checkpoint: 8 subagent runs used of 26. Task 6 waits on Task 2 (owner). | |
- Ruling: Task 2 token check uses the token-shaped pattern `github_pat_[A-Za-z0-9_]{20,}` — the plan's literal `grep -c github_pat_` matches its own text (2 hits, both in the plan) — cost if wrong: none; real-token check = 0 in history, config, tree.
- Note: enabling Pages via API with a fine-grained token needs Administration:write (403 without it); owner set Source = GitHub Actions in repo settings instead.
| T2 | Task 2 (session inline): pushed main b6f9da7 to pearyoxy/monthly-ledger; deploy run 47856139825 success; https://pearyoxy.github.io/monthly-ledger/ 200; manifest start_url/scope /monthly-ledger/, standalone; sw.js 200 | DONE — probe recorded in plan; install, standalone, airplane mode, persisted=true, share→Files resolves, picker works; token absent (history/config/tree = 0) |
- Ruling: Restore picker has no `accept` attribute — probe proved the unfiltered path; a filter could grey out the .json on iOS — cost if wrong: one extra tap (Choose File) for the owner.
| 9 | Task 6 mew-worker-heavy (3822662) | DONE_WITH_CONCERNS — build/test/tz/e2e 12/12 exit 0; ProbeSection gone; touched EntriesScreen (+2), SettingsScreen, 2 test assertions; flags pre-existing flaky Task 5 e2e (7/20 fails, reload before rename saved) |
| 10 | Task 6 mew-reviewer | PASS, 0 blocking, 9 advisory (top: Backup with categories: [] accepted, no re-seed — backup.ts:30). Confirms Task 5 e2e flake (5/20) and worker fix (30/30). Merged. |
- Ruling: Security review uses the adapter fallback (mew-reviewer, model opus, security brief over the whole app) instead of the `security-review` skill — all work is on `main`, so the skill's "pending changes" view would miss Tasks 1–5 — cost if wrong: none extra; same reviewer class.
- Ruling: advisory fixes folded into one combined fix dispatch after whole-branch + security review: Task 5 e2e flake (required for a green final suite), F1 tooLarge copy (EntryForm.tsx:12-13), reject Backup with empty `categories` — cost if wrong: one extra worker run.
| — | Checkpoint after wave 3: 10 subagent runs used of 26 | |
| 11 | Whole-branch review (mew-reviewer, opus) | PASS, 0 blocking, 9 advisory; e2e 11/12 (known Task 5 flake). Top W1: tabs fix current Month at mount — resume across midnight (2026-12-31→2027-01-01) leaves stale Month; fold into combined fix. |
| 12 | Security review (mew-reviewer, opus) | PASS, 0 blocking, 9 advisory; npm audit --omit=dev 0; test 315 passed. Top: S1 huge exportedAt blanks screen (backup.ts:93 → DataSection.tsx:97); S2 CSV formula injection (csv.ts:30); S3 keychain token — checked: only github.com keychain entry dated 2026-11-12 (pre-existing); Task 2 push used `-c credential.helper=` + extraHeader, so the token was never stored. |
- Ruling: CSV cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading `'` (OWASP) — security hardening; visible apostrophe on such notes is acceptable for a view-only export — cost if wrong: cosmetic apostrophe.
- Ruling: combined fix dispatch (mew-worker): Task 5 e2e flake; F1 copy; reject empty `categories`; W1 Month follows date change on resume; S1 timestamp bounds + top-level error boundary; S2 CSV neutralisation. F2 (openNew before live queries resolve) parked — sub-second window after launch.
| 13 | Combined fix dispatch (mew-worker, db73ff4) | DONE — all 6 fixes; build/test/tz/e2e 12/12/checks exit 0; flaky spec 30/30 |
| 14 | Fix round 1 scoped re-review (mew-reviewer) | PASS, 0 blocking, 5 advisory (top: Backup from a phone clock >1 day ahead rejected with generic message). Merged. |
| FV | Final verification on main ee4df20 (once): npm ci 0; build 0; test 0 (175 passed, 3 skipped TZ-guarded); test:tz 0; check:urls 0; check:precache 0; e2e 0 (12 passed); npm audit --omit=dev 0 vulns | green |
| — | Checkpoint before final gate: 14 subagent runs used of 26 | |
| T7 | Task 7: pushed main 3e75267; deploy run 47997745915 success; live bundle has Backup UI, no probe. Network check (Playwright, live URL, all 3 tabs + reload): 8 requests, 0 outside /monthly-ledger/. Summary screenshot reviewed: EUR only, Gregorian labels, donut+legend+6-Month bars OK (👨‍👩‍👧 renders as boxes in headless Chromium only — font, not app). | DONE — owner confirmed checks 1–12 on iPhone 13 |
| T2G | Tier-2 gate (session): all 15 Acceptance Criteria met — device checks by owner, reminder by unit tests (29\/30\/31 days), network by live Playwright check, suite green. Parked advisories: F2 openNew defaults before live queries resolve; Summary empty-state flash; bar values hover-only; Backup clock-skew generic message. 14 subagent runs of 26; 4 frontier waves + 1 fix round. | delivered |
