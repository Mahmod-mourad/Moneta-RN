# 010: Saved data lives in SQLite, in one file that belongs to one person

**Date:** 2026-12-26
**Status:** Accepted

## Context

The app has to open with the last known balances and transactions, also without a connection. The list can hold more than 10,000 rows, and a person filters, sorts and searches in it. Whoever signs in next on the same phone must see nothing of the person before.

## Decision

- **Screens read from SQLite. The network only fills it.** There is one path to the screen, so what shows with a connection and what shows without one cannot differ.
- **`expo-sqlite` with plain SQL.** Repositories write the statements. Values are always passed apart from the text, and only `data/` folders and the bootstrap may touch the database, which the architecture check enforces.
- **One file, for one person.** The id of its owner is in the file. Logging out closes and deletes it, and a file that belongs to somebody else is deleted before it is used. No query has to remember a `WHERE person = ?`.
- **Work is done one piece after another**, and a write is one transaction: all of a page is saved, or nothing. Work that was started before a log out is refused after it.
- **Migrations are a list that only grows.** A test opens a file of each older version and upgrades it. A file that cannot be opened is deleted and filled again, because the bank has the truth.
- **Amounts are whole minor units** in `INTEGER` columns. They are read as text, because a JavaScript `number` loses the last digits of large ones. An amount that does not fit in the column is refused.
- **The folder is kept out of backups**: by a flag on iOS that our native module sets, and by `allowBackup` on Android.

## Alternatives considered

- **Saving the cache of TanStack Query** (with MMKV or AsyncStorage). Much less code. Rejected: it saves answers, not rows. Filtering 10,000 rows would mean loading all of them into memory, and pages of several accounts could not be joined into one list. TanStack Query stays, for cancelling and for asking once.
- **Drizzle.** Typed rows and generated migrations. Rejected for five tables and a handful of statements: amounts would need a mapping of their own, and it adds a dependency and a build step for `.sql` files. Worth another look when there are many more tables.
- **One file for everybody, with the person in each row.** Rejected: one forgotten condition shows one customer the data of another.
- **SQLCipher**, which encrypts the file. Not done. The file is in the private folder of the app, which the phone encrypts by itself. A real bank would ask for it.

## Consequences

- Easier: filters, order and paging are SQL with an index, and the tests run on real SQLite in Node.
- Harder: rows are mapped by hand, and a typing mistake in a statement is found by a test and not by the compiler.
- Somebody who logs out and in again without a connection sees nothing until the bank answers.
- Not covered: a phone that was rooted while unlocked. See ADR 008.

## Compared with the iOS app

SwiftData there (its ADR 009), which gives types, migrations and change tracking, and filters in memory because its predicates were fragile. Here the filters are SQL, so nothing has to be read to be thrown away.

## Interview answer (60 seconds)

"The screens read from SQLite and the network only fills it, so offline is not a special case. I did not persist the query cache, because a cache of answers cannot be filtered or joined. Each person has a file of their own that log out deletes, so no query can forget whose data it reads."
