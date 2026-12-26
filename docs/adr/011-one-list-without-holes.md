# 011: One list of all accounts, and it never has a hole

**Date:** 2026-12-26
**Status:** Accepted

## Context

The bank pages each account on its own, 50 rows at a time, and can only search by text. The app shows one list for all accounts, newest first.

Putting the pages together is not enough. If the main account is loaded back to March and the savings account back to January, a list of everything back to January looks complete and misses the main account's February. In a bank app that is a wrong statement, and nobody would notice.

## Decision

- **Each account has a window:** the bank's mark for its next page, and the time of the oldest row it sent.
- **The list stops at the horizon**, the newest of those times. Older rows that are saved already wait. Loading more asks only the accounts that hold the list back.
- **The newest page either touches the saved rows or replaces them.** When more than one page of new rows came since the last time, the old ones would hide a gap, so the account starts again.
- **A page that arrives after the list was started again is thrown away.** It fits the old window, not the new one.
- **Filters and sorting are SQL on the phone.** When the answer could be wrong without older rows, the app loads them first and shows that it is doing so. A filter on one account loads that account only. Amounts are compared only inside one account, because currencies differ.
- **The screen reads the list in parts of 200 rows.** Each part goes on after the last row of the one before, not after a count, so rows that arrive at the top meanwhile do not shift it. A part costs the same at row 10,000 as at the top. After every change all parts are read again.
- **A search waits 300 ms, asks the bank, and keeps its answer in a table of its own.** Among the saved rows it would look like the list and hide holes. A newer text cancels the older request, and an answer is shown only for the text that it belongs to.
- **Without the bank a search looks through the saved rows** and says so.
- **A row that cannot be shown exactly is skipped, and the screen says that rows are missing.** It still counts for the window. An amount is never guessed.

## Alternatives considered

- **One list for each account, no list of everything.** No horizon needed. Rejected: "what did I spend last" is the question the screen is for.
- **Show everything that is saved and mark the gaps.** Rejected: a person cannot do anything with a gap, and sums and sorting would still be wrong.
- **Read the first rows again, twice as many each time.** Built first. Simple, and always one picture of the data, but at the end of a long list one read turned thousands of rows into objects while the person was scrolling.
- **Filters on the server.** Right for a real bank. This one has no such parameter, and they would not work without a connection.

## Consequences

- Easier: the rules are pure functions, so each way to make a hole is a short test.
- Harder: a filter can load a whole history once, about 100 requests for 10,000 rows. The bank's page size is the limit.
- A search shows the first page of each account. When the bank has more, the list is cut at one time for all accounts and says so.
- The words of a search are those of the bank, in English. "بقالة" finds nothing. On the phone, `LIKE` ignores upper and lower case only for A to Z.
- On Android the calendar dialog and the search field follow the language of the phone, not the one chosen in the app.

## Compared with the iOS app

The same rules of window and horizon (its ADR 009), written again from its tests. Two differences: filters are SQL here and code there, and the answer of a search is in a table, so the list, a filter and a search are one way of reading.

## Interview answer (60 seconds)

"The interesting bug is the one nobody sees: two accounts loaded to different dates, merged into one list, with a month missing. So each account knows how far back it reaches, and the list stops at the newest of those points. Search has the same care: an old answer can never replace a newer one, because the answer is saved together with its text."
