# Personal Monthly Ledger

A single person's record of day-to-day income and expenses, summarised month by month.

## Language

**Entry**:
One recorded movement of money — either income or expense — with a date, amount, currency, category, and optional note.
_Avoid_: Transaction, record, item

**Income**:
An Entry where money comes in to the owner.
_Avoid_: Revenue, earning

**Expense**:
An Entry where money goes out from the owner.
_Avoid_: Spending, cost, payment

**Category**:
A named bucket that classifies an Entry; every Category belongs to either Income or Expense, never both.
_Avoid_: Tag, type, group

**Month**:
A calendar month (1st to last day) — the period an Entry is counted in for its Monthly Summary.
_Avoid_: Cycle, period

**Monthly Summary**:
The totals of Income, Expense, and balance for one Month, broken down by Category, kept separately per Currency.
_Avoid_: Report, statement

**Currency**:
The money unit an Entry is recorded in — EUR or THB. Totals in different Currencies are never added together.
_Avoid_: Wallet, account

**Currency Exchange**:
Converting the owner's own money from one Currency to another; it is not an Entry — only its fee is recorded, as an Expense.
_Avoid_: Transfer

**Backup**:
A file containing all of the owner's data, used to restore it on this or another phone.
_Avoid_: Export (that word means the CSV for spreadsheets)

**CSV Export**:
A spreadsheet-readable list of Entries for viewing elsewhere; it cannot be restored from.
