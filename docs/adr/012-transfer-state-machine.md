# 012: The transfer is a state machine, and the screen only draws it

**Date:** 2026-12-31
**Status:** Accepted

## Context

A transfer goes from the form to a price, a review, an approval, a request and a result. On the way a person can go back, change the amount, tap twice, close the app or lose the connection. With one `useState` for each of these, somebody has to remember that "sending" and "editing" may never be true at the same time. The expensive mistake here is an approval that is used for a transfer that was changed after it.

## Decision

- **Ten states and twenty events in one pure function** (`domain/transition.ts`). `transition(state, event)` gives the next state, or `null` when the event does not fit. It knows no React, no clock and no network.
- **31 of the 200 pairs are legal.** The test walks all 200 against a written table, so a new state or event without a decision fails.
- **What was approved is a type.** Only the event `ownerConfirmed`, in the state `awaitingAuth`, makes a new `ConfirmedTransfer`. The event `restored` brings back one that was approved before the app was closed. The request takes nothing else. The event names the quote it was given for, and an approval for another quote is refused.
- **An edit takes the approval back.** Every edit leads to `draft`, and only a new price leads out of it.
- **The state lives outside React**, in a small store that the screen reads with `useSyncExternalStore`. The lock screen can take the whole tree away, and the transfer is still there. The first tap sets "busy" in the same call, before anything waits, so twenty taps in one frame are one transfer.
- **Work belongs to a sign-in.** Each step holds a `Turn`. When the person signs out, the turn is void, and an answer that comes later changes nothing for the next person.
- **One screen, no route for each step.** Otherwise a link or the Back button could open "confirm" for a transfer that is not there. On Android, Back in the review leads to the form.

## Alternatives considered

- **XState.** Good tools and pictures. Rejected: the whole table is 150 lines, and a library for it would be one more thing to learn before the rules can be read.
- **`useReducer` in the screen.** The same function would fit. Rejected because the state would end with the screen, and the app lock removes the screen.
- **A route for each step.** Usual for a wizard, and Back comes for free. Rejected for the reason above.
- **TanStack Query's `useMutation` for sending.** It fits a request that failed or did not. This one has a third answer, "nobody knows", and that has to outlive the app.

## Consequences

- Easier: every rule about money is a test without a screen, a phone or a bank.
- Harder: a new step needs a state, its row in the table and a view. The compiler asks for the view, the test for the row.
- While a price is asked for, the form stays open. A price for what was typed before is thrown away.

## Compared with the iOS app

The same machine, checked against its table of today: 200 pairs, 31 legal moves. There it is an `enum` in Swift, here a union of types. What differs is what an approval carries: here it has a signature.

## Interview answer (60 seconds)

"I modelled the transfer as a state machine, because the bug I was afraid of is an approval that gets used for something the person changed afterwards. There are ten states and twenty events, and one pure function says which of the 200 pairs are allowed. The test covers all 200. Only one event can make a confirmed transfer, and the send function accepts nothing else, so sending without approval does not compile. The screen draws the state and has no rules of its own."
