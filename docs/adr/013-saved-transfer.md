# 013: One key for each confirmed transfer, saved before it is sent

**Date:** 2026-12-31
**Status:** Accepted

## Context

A request to send money can be repeated by a double tap, a retry after a timeout, or a person who opens the app again and does not know what happened. The bank must move the money once. The bank can only see that two requests are the same one when the app says so. If the app is closed between the request and the answer, that knowledge must not be lost with it.

## Decision

- **One idempotency key for each confirmed price.** It is made when the person approves, is part of what is signed, and is used for every repetition. A new price needs a new approval and gets a new key. The bank answers the same key with the same transfer.
- **Saved before the first request.** The key, the price, the draft, the signature and the time go to the disk first. When that fails, nothing is sent and the screen says so.
- **In a file of its own**, `sent-transfer.db`: one row, written at once and with `synchronous=FULL` (and `fullfsync` for iOS). The person's database (ADR 010) is a copy of what the bank knows and may be thrown away and loaded again. This is the one thing on the phone that the bank may not know, so it cannot live there.
- **It belongs to one person.** It is deleted when they log out, or when somebody else signs in. When the bank ends the session it stays, because the same person will sign in again and still has the question. Logging out while a transfer has no answer warns about it first.
- **Deleted with the answer.** What is saved is only ever a question.
- **The API client never repeats a POST** ([ADR 006](006-own-api-client.md)). What sends money again is in [ADR 014](014-unknown-outcome.md), and it is always the same key.

## Alternatives considered

- **A key for each request, or for each tap.** Then two taps are two transfers.
- **A key for each opened form.** Rejected: the person may change the amount, and the bank would refuse the same key with another content, or worse, answer with the first transfer.
- **A row in the person's database.** Simpler, one file less, and the first draft of this design. Rejected in review: that database is deleted when it is damaged, and exactly then a transfer without an answer would vanish without a word.
- **SecureStore.** Encrypted, but on iOS it survives the app being deleted, and it is not made for writes that have to be on the disk before the next line runs.
- **Only disabling the button.** It helps against a double tap that React has already drawn, and against nothing else.

## Consequences

- Easier: "what happens if the app is killed here?" has the same answer for every line after the save.
- The name, the IBAN and the amount are on the disk while a transfer has no answer. The file is in the app's private folder, protected like the rest (ADR 010) and left out of backups.
- The bank keeps a key for 24 hours. What the app does near that limit is in ADR 014.
- Deleting at log out is a best effort. If the app is killed in the moment between the end of the session and the deletion, or if the phone refuses to delete, the saved transfer stays. It is shown only to the same person after a new sign-in, and is deleted when somebody else signs in.
- When the file cannot be read, the app cannot say what was in it. It opens the form and says to look in the transactions first.

## Compared with the iOS app

The same idea and the same guarantee: the Swift app also survives a restart in the middle of a transfer without an answer. There the transfer is saved through its own storage actor, here in a second SQLite file.

## Interview answer (60 seconds)

"Every confirmed transfer gets one idempotency key, and I save it to disk before the first request goes out. If that write fails, I don't send. After that it doesn't matter where the app dies: on the next start the key is still there, and I ask the bank about it. The key belongs to the confirmed price, not to the tap or the request, so twenty taps or three retries are one transfer. I tested that by killing the app after a lost response and then reading the bank's own list."
