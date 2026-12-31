# 019: What a person writes is saved first, sent later, and joined field by field

**Date:** 2026-12-31
**Status:** Accepted. Tested on real SQLite with Jest and against the running mock bank. Tried in airplane mode on an Android emulator (`.maestro/notes.yaml`): written, app closed and opened, sent when the network was back. Not tried on a real phone.

## Context

A person writes a note on a payment in the metro and expects it to be there later, on every phone. This phone and another one can then both change the same payment before they meet. Until now the app only read from the bank. Its one write, a transfer, needs a connection.

## Decision

- **A note, tags and a category of one's own can be written offline. A transfer cannot.** It depends on a balance, a price and a face that may be out of date when the connection returns. A payment that leaves hours later, without the person looking, is worse than an error now.
- **An edit is saved before anything is sent**, in one SQLite transaction with what the screen shows. After that the app may be killed at any line.
- **An edit is what changed, not the result.** It keeps the old text of the note and the tags that came and went. Only so can it be joined with a change that was made elsewhere.
- **The queue is ours: a table and a class of about 150 lines.** One run at a time: first bring in what is new (`GET /changes`), then send the edits in order. After a failure it waits 2 seconds, then twice as long each time, up to 5 minutes. It starts at sign-in, when the app comes to the front, when the phone is online again, after each edit, and when the list is pulled down. The clock, the network and the storage are given to it, so a test can play all of them.
- **The bank decides whether an edit is based on the newest copy** (`If-Match`), and it knows an edit that it already has by its id (`Idempotency-Key`). When it says that the copy is old, the app reads the new one and joins again:
  - only one side changed a field: that change wins;
  - both chose a category: the last one wins, because it is one tap to change back;
  - tags: what both sides added and removed is combined;
  - both wrote the note, or the tags are more than ten together: **the person is asked.**
- **An answer counts only for what was on the screen.** If the other version changed while the person was choosing, nothing is replaced and they are asked again.
- **One edit that waits for the person holds back only its own payment.**

## Alternatives considered

- **The paused mutations of TanStack Query.** The library is here already, and it can save them and go on after a restart. Rejected: its unit is one call with fixed input. Between the tap and the call this app has to read the bank's newest copy, join it with the edit, and perhaps ask the person. The saved input would also live in another place than what the screen shows, so the two could differ after a crash.
- **The last one wins, for notes too.** No question, no screen. Rejected: it deletes a text that somebody wrote, and says nothing.
- **Merging two texts letter by letter** (CRDT). Rejected: two sentences become one that nobody wrote.
- **A general engine that every feature can use,** as in the Swift app. Not now: there is one kind of document here. The second one will show what they have in common.
- **Saving a number of tries and the version with each edit.** Rejected: nothing would read them. The merge needs the old text, and the version comes from the newest copy.

## Consequences

- The saved file now has something that the bank may not have. So when the bank ends a session, the file of a person with unsent edits stays, closed, until they sign in again. It is deleted at a log out, which warns first, and when somebody else signs in. **A damaged file is still thrown away, and unsent edits go with it.**
- The lists show the person's own category and filter by it. The search of the bank knows only the bank's words, so it does not find a note or a tag.
- When an answer was lost and somebody else then rewrote the same note, the person is asked although their text had arrived. That is one question too many, and nothing is lost.
- The bank remembers the last twenty edits of a payment. An answer that was lost longer ago than that can lead to an edit being applied twice. No money moves here.
- **There is no sync in the background.** iOS and Android only promise to start such work at some time, or never, and it would need one more package. The edits go out when the app is opened.

## How it was checked

- Sixty games with a fixed seed each: two phones write on the same payments, a third of all requests fail before or after the bank did the work, apps are killed and the bank restarts. In the end every edit is at the bank once.
- The engine was broken on purpose in three ways: a conflict counts as sent, a lost answer counts as sent, each try gets a new id. The tests failed each time.
- Two phones against the running mock bank: a real `409`, the question, and both phones show the version that was chosen.

## Compared with the iOS app

The same rules for joining, on purpose: a person can have both phones. There the queue is SwiftData, an actor and a package that three features share. Here one thread makes "one run at a time" a field and not a lock, and one SQL transaction holds both the edit and what is shown, which there are two stores.

## Interview answer (60 seconds)

"Every edit goes into SQLite first, in the same transaction as the change on the screen, so killing the app loses nothing. A small engine sends them in order, with an idempotency key for each edit and the version it was based on. If the server says the version is old, I do a three-way merge per field: tags are combined, the last category wins, and only when both sides rewrote the same note I ask the person. I didn't use TanStack's paused mutations, because they replay a call, and I need to merge between the tap and the call. I tested it with two simulated phones on a network that loses a third of all requests, with fixed seeds."
