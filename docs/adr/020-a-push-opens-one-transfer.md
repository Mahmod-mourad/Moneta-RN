# 020: A push says which transfer, and nothing else

**Date:** 2026-12-31
**Status:** Accepted for the link and its screen, which are tested with Jest. The app does not ask for a push address yet, so no push arrives on a phone.

## Context

A transfer can end minutes after the app was closed. The backend then sends a push with `moneta://transfers/trf_…` in its data. A tap on it has to show that one transfer. Anybody can write such a link, and a push is shown on a locked phone and passes through the servers of Google and Apple.

## Decision

- **The push has the id and a fixed sentence.** No amount, no name, no IBAN. The app asks the bank for the rest, with the session of the person who is signed in.
- **The id is checked before anything is done with it** (`trf_` and 1 to 64 letters, digits or `-`). Everything else is an unknown address.
- **A transfer of somebody else looks like one that does not exist.** The bank answers both in the same way, and the screen does too.
- **The link waits behind the sign-in and the app lock**, like every other route.
- **The screen only looks.** It cannot send, repeat or cancel, and it keeps nothing after it is closed. While the transfer is on its way it asks again, with longer pauses each time.
- **The bank says `transfers`, the tab is called `transfer`.** One function, `redirectSystemPath`, translates, so the backend sends the same link to both apps.

## Alternatives considered

- **Put the result into the push and show that.** Faster, and it works offline. Rejected: a forged link could then show "Transfer completed" for a payment that never happened, and the amount would be on the lock screen.
- **Open the list of payments.** No new screen. Rejected: a transfer that failed is not in that list, and that is the one the person has to hear about.

## What is missing

To receive a push on Android the app needs a Firebase project and the package `expo-notifications`. Both are for the owner of the repo to decide. The backend side is built and tested with a stand-in for Firebase.

## Interview answer (30 seconds)

"The push has only an id. The app validates it, waits until the person is signed in and unlocked, and then asks the bank with their session. So a forged link can't show a fake payment, someone else's transfer looks like it doesn't exist, and nothing private is on the lock screen."
