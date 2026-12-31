# 014: "Nobody knows" is an answer, and it closes the form

**Date:** 2026-12-31
**Status:** Accepted

## Context

After a timeout the app does not know whether the money moved. Most apps say "Something went wrong, try again". A person who then tries again pays twice, or pays in some other way while the first transfer goes through.

## Decision

- **After the request was sent, everything that is not a clear refusal is "unknown"**: a timeout, a dropped line, a 5xx, an answer that cannot be read. So is any kind of error that is added later and forgotten here.
- **Ask first.** The app asks the bank by key. If it finds the transfer with the same amount and IBAN, that is the answer.
- **Not there? The same request once more**, with the same key and the same signature. The bank can never make two of it. By itself the app does that only within two minutes. When it was asleep for longer, it waits for a tap.
- **On that second request only a refusal of the transfer itself ends the question.** "Too many requests", an ended session or a changed balance do not: the first request may be what changed the balance. "The price ran out" does end it, because the bank looks for the key first and would have found it.
- **"Never seen" is believed for 23 hours**, one less than the bank keeps a key, and not when the clock says that it was sent in the future. After that the app never sends. A clock that somebody sets back by a few hours can fool this. Then the bank still refuses, because a price can be used once and lasts five minutes. It opens the form and says to look in the transactions first.
- **After a restart the app asks by itself and never sends by itself.** Hours may have passed, and the person may have paid in some other way. A tap on "Check now" is needed, and the text next to it says what it does.
- **The form stays closed until the question is answered**, and the tab has a mark. A transfer that the bank has and is still working on is something else: it can be left, and a new one can start.
- **Asking about a pending transfer belongs to the screen.** It stops with the screen, the tab or the app, slows down, and ends after about two minutes.

## Alternatives considered

- **"It failed, try again."** The usual way, and the cause of double payments.
- **Send again at once without asking.** Safe with a good bank, because of the key. Rejected: asking is cheaper, and it does not depend on that promise alone.
- **Send again by itself after a restart.** Less work for the person. Rejected: they are not looking, and it is their money.
- **Leave the form open.** Then somebody can start a second transfer while the first may have arrived.
- **Keep asking in the background.** Phones do not promise to run it, and a push message from the bank is the right tool.

## Consequences

- **Android repeats by itself, below our code.** When a connection breaks, OkHttp sends the request again, also a `POST`, and says nothing. The first run on the emulator showed it: one tap, two requests, and the second was answered with the transfer of the first. So the key is needed even in an app that never repeats anything.
- Someone without a connection cannot start another transfer after one was lost. That is meant.
- The mock bank has a switch that makes the transfer and drops the answer (`lost_response`), so all of this was run against a real server and not only against fakes.
- A bank without a question by key would need another way, for example the list of transfers.

## Compared with the iOS app

The same rules, from the same tests. Both apps ask after a restart and send only after a tap.

## Interview answer (60 seconds)

"A timeout on a payment is not a failure, it is a question. So my app has a third result, 'it may have arrived'. It asks the bank for the idempotency key. If the bank has it, done. If not, it sends the same request once more with the same key. After a restart it asks by itself but sends only when the person taps, because they may have paid some other way by then. And while the question is open, the form is closed."
