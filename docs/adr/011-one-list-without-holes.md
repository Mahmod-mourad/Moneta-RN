# 011: One list of all accounts, and it never has a hole

**Date:** 2026-12-26
**Status:** Accepted, changed on the same day after a code review: rows at the very moment of the horizon, searches that get newer, and a word for everything that is missing.

## Context

The bank pages each account on its own, at most 100 rows at a time, and can only search by text. The app shows one list for all accounts, newest first.

Putting the pages together is not enough. If the main account is loaded back to March and the savings account back to January, a list of everything back to January looks complete and misses the main account's February. In a bank app that is a wrong statement, and nobody would notice.

## Decision

- **Each account has a window:** the bank's mark for its next page, and the time of the oldest row it sent.
- **The list stops at the horizon**, the newest of those times, and shows only what is newer. Rows of that very moment wait too, because the next page can begin with another one of the same moment. Loading more asks only the accounts that hold the list back.
- **The newest page either touches the saved rows or replaces them.** When more than one page of new rows came since the last time, the old ones would hide a gap, so the account starts again.
- **A refresh saves the newest pages of all accounts, or none of them.** So the list has one age, and the screen can say it.
- **A page that cannot be right is not saved.** One that arrives after its account started again fits the old window, not the new one. One that is not older than the rows before it would come for ever, from a bank that goes in a circle.
- **Filters and sorting are SQL on the phone.** When the answer could be wrong without older rows, the app loads them first and shows that it is doing so. A filter on one account loads that account only. Amounts are compared only inside one account, because currencies differ.
- **The screen reads the list in parts of 200 rows.** Each part goes on after the last row of the one before, not after a count, so rows that arrive at the top meanwhile do not shift it. It is grouped by day once, and older rows are asked for three screens before the end. So the list costs the same at row 10,000 as at the top ([measured](../performance.md#all-10200-rows)). Older rows from the bank stand below all others, so only they are read. After any other change all parts are read again, while the rows on screen stay.
- **Rows that arrive do not move the ones that somebody reads, except at the top.** There the newest payment has to be seen. FlashList does the first part by itself, but at the top as well: it holds the first thing on screen in its place, and a new payment went out of sight above it. So the notices are the first item of the list, not a header. They are always there, and nothing arrives above them.
- **A search waits 300 ms, asks the bank, and keeps its answer in a table of its own.** Among the saved rows it would look like the list and hide holes. A newer text cancels the older request, and an answer is shown only for the text that it belongs to. Pulling the results down asks again. When that fails they stay, with their age above them. What was found is a list of its own on screen too, so it starts at its top, wherever the other one was.
- **Without the bank a search looks through the saved rows** and says so. It asks the bank as soon as the phone is online again.
- **Everything that is missing is named.** A row that cannot be shown exactly is skipped, and the screen says that rows are missing. It still counts for the window. An amount is never guessed. An account that cannot be read is named too, and so are older rows that could not be loaded.
- **"Nothing here" is said last.** An empty list is a statement about somebody's money. It is shown only when all that it depends on was loaded and read, together with every reason why it may still be wrong.

## Alternatives considered

- **One list for each account, no list of everything.** No horizon needed. Rejected: "what did I spend last" is the question the screen is for.
- **Show everything that is saved and mark the gaps.** Rejected: a person cannot do anything with a gap, and sums and sorting would still be wrong.
- **Show the rows at the horizon as well.** Built first, and it looks harmless. With a bank that books by the day, 18 of 141 filters "from this day" then missed a row of that day, and nothing said so. The review found that with random data.
- **Read the first rows again, twice as many each time.** Built first. Simple, and always one picture of the data, but at the end of a long list one read turned thousands of rows into objects while the person was scrolling.
- **Group the whole list again for each part.** Built first, simpler, and right in every test. Near the end of 10,200 rows it stopped JavaScript on iOS for 127 ms, for every 200 more. Only scrolling the whole way in a release build showed that.
- **Other ways to keep a list at its top.** Turning off what FlashList does moves the rows under somebody who reads. Turning it on and off with the scroll position still holds on to an old row. Scrolling to the top after new rows ends under the large title on iOS, because the list begins above zero there.
- **Filters on the server.** Right for a real bank. This one has no such parameter, and they would not work without a connection.

## Consequences

- Easier: the rules are pure functions, so each way to make a hole is a short test.
- Harder: a filter can load a whole history once, about 100 requests for 10,000 rows. The bank's page size is the limit.
- At the end of what was loaded a few rows are on the phone and not on the screen, until the next page comes. When they are all there is, the next page is loaded at once.
- When one account fails, the others are not refreshed either. The notice says how old the list is.
- A search shows the first page of each account. When the bank has more, the list is cut at one time for all accounts and says so.
- The words of a search are those of the bank, in English. "بقالة" finds nothing. On the phone, `LIKE` ignores upper and lower case only for A to Z.
- On Android the calendar dialog, the search field and the spoken name of the back arrow follow the language of the phone, not the one chosen in the app.

## Compared with the iOS app

The same rules of window and horizon (its ADR 009), written again from its tests. Three differences: filters are SQL here and code there, the answer of a search is in a table, so the list, a filter and a search are one way of reading, and rows at the horizon wait here.

## Interview answer (60 seconds)

"The interesting bug is the one nobody sees: two accounts loaded to different dates, merged into one list, with a month missing. So each account knows how far back it reaches, and the list stops at the newest of those points. Search has the same care: an old answer can never replace a newer one, because the answer is saved together with its text. And an empty list is the last thing the app says, because it is a statement about somebody's money."
