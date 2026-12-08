# Fix round 1 review package
Worktree: /Users/phraephaksai/Projects/monthly-ledger/.claude/worktrees/agent-aaaee1936d95b42bf
BASE: 5b806ff97d7f3c680eb0826b41846422f0a96e73  HEAD: db73ff444014ccca74371fd60c6bbf1c12eb37f4

## git log
db73ff4 Fix round 1 report
57147f2 Fix S1: top-level error boundary with Thai message and reload button
072d90c Fix S2: neutralise CSV formula injection in text cells
6b1e897 Fix W1: current Month follows the date on resume unless the owner navigated away
161be3d Fix F1: correct message for a too-large amount
26489e9 Fix: reject Backups without Categories and with invalid or far-future timestamps
f111f1b Fix: wait for persisted rename before reload in categories e2e

## diff --stat
 .../2026-12-07-monthly-ledger-pwa/fix-round-1.md   |  49 ++++++++++
 e2e/categories.spec.ts                             |   2 +
 src/db/backup.test.ts                              |  13 ++-
 src/domain/backup.test.ts                          |  69 ++++++++++++--
 src/domain/backup.ts                               |  22 +++--
 src/domain/csv.test.ts                             |  41 +++++++++
 src/domain/csv.ts                                  |  22 ++++-
 src/index.css                                      |   6 ++
 src/main.tsx                                       |   5 +-
 src/ui/ErrorBoundary.test.tsx                      |  49 ++++++++++
 src/ui/ErrorBoundary.tsx                           |  37 ++++++++
 src/ui/entries/EntriesScreen.test.tsx              |  66 +++++++++++++-
 src/ui/entries/EntriesScreen.tsx                   |   5 +-
 src/ui/entries/EntryForm.tsx                       |   2 +-
 src/ui/settings/DataSection.test.tsx               |  19 ++++
 src/ui/summary/SummaryScreen.test.tsx              |  34 ++++++-
 src/ui/summary/SummaryScreen.tsx                   |   5 +-
 src/ui/useCurrentMonth.test.tsx                    | 100 +++++++++++++++++++++
 src/ui/useCurrentMonth.ts                          |  38 ++++++++
 19 files changed, 559 insertions(+), 25 deletions(-)

## changed files
docs/plans/reports/2026-12-07-monthly-ledger-pwa/fix-round-1.md
e2e/categories.spec.ts
src/db/backup.test.ts
src/domain/backup.test.ts
src/domain/backup.ts
src/domain/csv.test.ts
src/domain/csv.ts
src/index.css
src/main.tsx
src/ui/ErrorBoundary.test.tsx
src/ui/ErrorBoundary.tsx
src/ui/entries/EntriesScreen.test.tsx
src/ui/entries/EntriesScreen.tsx
src/ui/entries/EntryForm.tsx
src/ui/settings/DataSection.test.tsx
src/ui/summary/SummaryScreen.test.tsx
src/ui/summary/SummaryScreen.tsx
src/ui/useCurrentMonth.test.tsx
src/ui/useCurrentMonth.ts
