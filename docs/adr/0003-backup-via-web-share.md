# Backup files leave the app through the Web Share sheet

Probe results on the owner's iPhone 13 (installed Home Screen app, December 2026) showed that `<a download>` only opens a preview, while `navigator.share({ files })` with an `application/json` file offers Save to Files and resolves after saving. So Backup and CSV Export are handed over with Web Share (no `title`/`text`, which add stray messages in chat apps), `lastBackupAt` is set only when the share resolves, and `<a download>` is kept only as a fallback that asks the owner to confirm. Restore uses `<input type="file">` without an `accept` filter, because that path was proven on the device and a filter risks greying out `.json` files; validation rejects anything that is not a Backup.

## Consequences

- Restore always starts from the in-app button; tapping a Backup in the Files app only previews it (a web app cannot be a file handler on iOS).
- If a future iOS changes Web Share file support, Backup falls back to the download path with a manual "saved?" confirmation.
