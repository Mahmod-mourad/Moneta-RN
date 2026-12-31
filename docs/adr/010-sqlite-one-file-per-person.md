# 010: Saved data lives in SQLite, in one file that belongs to one person

**Date:** 2026-12-26
**Status:** Accepted, changed on the same day after a code review: a damaged file, a file that could not be opened, and a log out that was cut off.

## Context

The app has to open with the last known balances and transactions, also without a connection. The list can hold more than 10,000 rows, and a person filters, sorts and searches in it. Whoever signs in next on the same phone must see nothing of the person before.

## Decision

- **Screens read from SQLite. The network only fills it.** There is one path to the screen, so what shows with a connection and what shows without one cannot differ.
- **`expo-sqlite` with plain SQL.** Repositories write the statements. Values are always passed apart from the text, and only `data/` folders and the bootstrap may touch the database, which the architecture check enforces.
- **One file, for one person.** The id of its owner is in the file. Logging out closes and deletes it, and a file that belongs to somebody else is deleted before it is used. No query has to remember a `WHERE person = ?`. The app can be killed in the middle of a log out, so a start without a session deletes the file too.
- **Work is done one piece after another**, and a write is one transaction: all of a page is saved, or nothing. Work that was started before a log out is refused after it.
- **Migrations are a list that only grows.** A test opens a file of each older version and upgrades it. A file that has the current version already is opened without writing, so saved data can be read on a phone that is full.
- **A file that cannot be used is thrown away and filled again**, because the bank has the truth. That is checked when it is opened, and again later, because SQLite reports a damaged page only when it reads it. The screen says that something went wrong, and "Try again" loads everything into a new file. When no file can be opened at all, the next piece of work tries again.
- **Amounts are whole minor units** in `INTEGER` columns. They are read as text, because a JavaScript `number` loses the last digits of large ones. An amount that does not fit in the column is refused.
- **The folder is kept out of backups**: by a flag on iOS that our native module sets, and by `allowBackup` on Android.

## Alternatives considered

- **Saving the cache of TanStack Query** (with MMKV or AsyncStorage). Much less code. Rejected: it saves answers, not rows. Filtering 10,000 rows would mean loading all of them into memory, and pages of several accounts could not be joined into one list. TanStack Query stays, for cancelling and for asking once.
- **Drizzle.** Typed rows and generated migrations. Rejected for seven tables and a handful of statements: amounts would need a mapping of their own, and it adds a dependency and a build step for `.sql` files. Worth another look when there are many more tables.
- **One file for everybody, with the person in each row.** Rejected: one forgotten condition shows one customer the data of another.
- **Checking the whole file at each start** (`PRAGMA quick_check`). Rejected: it reads every page before the first screen, and a page can be damaged later than that.
- **SQLCipher**, which encrypts the file. Not done. The file is in the private folder of the app, which the phone encrypts by itself. A real bank would ask for it.

## Consequences

- Easier: filters, order and paging are SQL with an index, and the tests run on real SQLite in Node.
- Harder: rows are mapped by hand, and a typing mistake in a statement is found by a test and not by the compiler.
- A read waits for the write before it. With one connection there is nothing that could get in between.
- `expo-sqlite` passes a failure on as a sentence, so damage is recognised by the words of SQLite in it.
- After a log out everything comes from the bank again, also for the same person.
- Since module 6 this file has something that the bank may not have too: notes that were written without a connection. When the bank ends the session, it is kept for the same person as long as there are any ([ADR 019](019-notes-are-edited-offline.md)). A damaged file is still thrown away.
- Not covered: a phone that was rooted while unlocked. See ADR 008.
- Since module 4 one thing is on the phone that the bank may not have: a transfer without an answer. It is in a file of its own, so that this one can still be thrown away ([ADR 013](013-saved-transfer.md)).

## How it was checked

The tests run on real SQLite in Node. These were also done by hand on an Android emulator:

| What was done to the file                                         | What happened                                                                                                                                                                                                     |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Three pages overwritten, among them the one of `transactions`     | Home showed the balances. Transactions said "Could not load". "Try again" loaded everything into a new file, without faults                                                                                       |
| The file of another person put in its place, without a connection | Nothing of it was shown, and it was gone afterwards                                                                                                                                                               |
| Put back after a log out, as if the app had been killed meanwhile | Gone at the next start, before anybody signed in                                                                                                                                                                  |
| The phone filled up to the last byte (a release build)            | Home and Transactions opened with what was saved and said how old it is. After making room "Try again" loaded at once. The tab bar had no icons until the next start, because `expo-symbols` writes them to files |

Not tried on iOS, and not on a phone.

## Compared with the iOS app

SwiftData there (its ADR 009), which gives types, migrations and change tracking, and filters in memory because its predicates were fragile. Here the filters are SQL, so nothing has to be read to be thrown away.

## Interview answer (60 seconds)

"The screens read from SQLite and the network only fills it, so offline is not a special case. I did not persist the query cache, because a cache of answers cannot be filtered or joined. Each person has a file of their own that log out deletes, so no query can forget whose data it reads. And because the bank has the truth, a damaged file is not repaired. It is thrown away and loaded again."
