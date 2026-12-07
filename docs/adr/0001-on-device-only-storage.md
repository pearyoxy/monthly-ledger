# All ledger data lives only on the owner's phone

Entries are stored only in the browser storage of the installed web app on the owner's iPhone; there is no server, account, or cloud sync. The owner chose maximum privacy and simplicity over multi-device access. Because a lost phone means lost data, the app must provide a Backup file (export + restore) and nag when no Backup has been made for 30 days.

## Consequences

- No login, no backend; the app is static files only.
- Moving to a new phone = restore from a Backup file.
- Adding sync later means introducing accounts and a server — a substantial change.
