# 007: Requests share one token renewal, and a request stays in its session

**Date:** 2026-12-25
**Status:** Accepted. Seen in the log of the mock bank with both platforms: one renewal after an access token ran out.

## Context

The access token is short lived. When it runs out, the screens that are loading all get a 401 together. Each refresh token works once, and the server ends the whole session when one is used twice, because that looks like theft. So two renewals at the same time would sign the person out.

JavaScript runs one thing at a time, but every `await` lets something else in between. A sign-out or a new sign-in can happen while a renewal is on its way.

## Decision

`Session` in `packages/networking` is the only owner of the tokens.

- **One renewal.** The first 401 starts it and the others wait for the same promise. A request that comes back late with the old token gets the new one without another renewal.
- **Cancelling a request ends its wait, not the renewal**, because others may need it.
- **Every session has a number.** A request takes it before its first attempt and keeps it for every repeat. After a sign-out or a new sign-in it fails, so it never goes out in the name of the next person.
- **Changes are made one after another**, storage included, so two changes never mix. After a write that failed, memory and Keychain can still differ until the next launch.
- **The server is told whenever a session ends**, also when the sign-in stops half way. When the phone cannot delete the tokens, nothing has ended, and the app says so. It is told once: a log out without a connection is not repeated later, and the refresh token then ends by its age.
- **The new pair is saved before it is used.** If saving fails, the session goes on in memory and the app is told.
- **Only a "no" from the server ends the session.** No connection, a timeout or a 5xx keeps it.
- **A new token that is refused too ends the session.** There is no second renewal, so no loop.

## Alternatives considered

- **Renew ahead of time, from `expiresIn`.** Rejected: it trusts the clock of the phone and the 401 still has to be handled.
- **A queue of failed requests**, the usual interceptor recipe. Rejected: it is a second list to keep right on errors and cancels. A shared promise already is that queue.

## Consequences

- Easier: features never see a token.
- If the answer to a renewal is lost on the way, the server has used up the old refresh token and the next renewal is refused. The person has to sign in again. A real server would allow a short grace period.
- A `POST` is sent again after a 401. That is safe only because the server checks the token before it does anything.

## Compared with the iOS app

There the owner is a Swift `actor` and storage is synchronous, so a change and its save cannot be interrupted. Here storage is asynchronous and a class gives no such promise, so changes wait for their turn in a chain of promises.

## Interview answer (60 seconds)

"Ten requests get a 401 at once and exactly one renewal goes out, because they wait for the same promise. The part people forget is the next person: someone signs out during the renewal and someone else signs in. Each request keeps the number of its session, so an old one fails instead of being sent with the wrong token. There are tests for both."
