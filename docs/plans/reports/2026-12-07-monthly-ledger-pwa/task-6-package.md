# Task 6 review package
Worktree: /Users/phraephaksai/Projects/monthly-ledger/.claude/worktrees/agent-ae5e25a49b598f8b0
BASE: b6f9da77a2774d34aad85713bfe5f76e48da87f6  HEAD: 382266218046ea3018281eef76599567dc479c7b

## git log
3822662 Task 6: Backup, Restore, CSV Export, reminder

## diff --stat
 README.md                                          |  36 +-
 .../2026-12-07-monthly-ledger-pwa/task-6.md        | 180 +++++++++
 e2e/backup.spec.ts                                 | 180 +++++++++
 e2e/offline.spec.ts                                |   2 +-
 src/db/backup.test.ts                              | 217 +++++++++++
 src/db/backup.ts                                   |  55 +++
 src/domain/backup.test.ts                          | 287 ++++++++++++++
 src/domain/backup.ts                               | 207 ++++++++++
 src/domain/csv.test.ts                             | 138 +++++++
 src/domain/csv.ts                                  |  50 +++
 src/domain/reminder.test.ts                        |  76 ++++
 src/domain/reminder.ts                             |  40 ++
 src/ui/backup/BackupReminder.test.tsx              | 164 ++++++++
 src/ui/backup/BackupReminder.tsx                   |  43 +++
 src/ui/backup/backup.css                           |  79 ++++
 src/ui/backup/fileDelivery.test.ts                 | 180 +++++++++
 src/ui/backup/fileDelivery.ts                      | 122 ++++++
 src/ui/backup/useBackup.tsx                        |  97 +++++
 src/ui/entries/EntriesScreen.tsx                   |   2 +
 src/ui/settings/DataSection.test.tsx               | 426 +++++++++++++++++++++
 src/ui/settings/DataSection.tsx                    | 133 ++++++-
 src/ui/settings/ProbeSection.test.tsx              |  90 -----
 src/ui/settings/ProbeSection.tsx                   |  96 -----
 src/ui/settings/SettingsScreen.test.tsx            |   5 +-
 src/ui/settings/SettingsScreen.tsx                 |   2 -
 25 files changed, 2713 insertions(+), 194 deletions(-)

## changed files
README.md
docs/plans/reports/2026-12-07-monthly-ledger-pwa/task-6.md
e2e/backup.spec.ts
e2e/offline.spec.ts
src/db/backup.test.ts
src/db/backup.ts
src/domain/backup.test.ts
src/domain/backup.ts
src/domain/csv.test.ts
src/domain/csv.ts
src/domain/reminder.test.ts
src/domain/reminder.ts
src/ui/backup/BackupReminder.test.tsx
src/ui/backup/BackupReminder.tsx
src/ui/backup/backup.css
src/ui/backup/fileDelivery.test.ts
src/ui/backup/fileDelivery.ts
src/ui/backup/useBackup.tsx
src/ui/entries/EntriesScreen.tsx
src/ui/settings/DataSection.test.tsx
src/ui/settings/DataSection.tsx
src/ui/settings/ProbeSection.test.tsx
src/ui/settings/ProbeSection.tsx
src/ui/settings/SettingsScreen.test.tsx
src/ui/settings/SettingsScreen.tsx
