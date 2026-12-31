# 016: The words are the model's, the amounts are the bank's

**Date:** 2026-12-31
**Status:** Accepted

## Context

The backend has an assistant that answers questions such as "How much did I spend on dining last month?". A language model writes the sentence. A model can write a wrong amount, and in a bank a wrong amount that looks right is worse than no answer.

## Decision

- **Words and figures come apart, and the screen keeps them apart.** The bank sends the sentence and, next to it, what its tools returned. The figures are read as `Money` and drawn with the same rows as the accounts. They never passed through the model.
- **No words is an answer too.** When the model wrote an amount that no tool returned, the bank sends no sentence. The screen says why, and shows the figures alone.
- **Exact or not at all.** A card with an amount, a day or a currency that the app cannot read exactly is left out, and a line says that something is missing.
- **The screen can only ask.** There is no button in an answer, no link, and no way from here to a transfer. The text of the model is drawn as plain text.
- **Nothing is saved.** The questions live in memory until the person signs out or the app is closed. Up to four answers are sent along with the next question, so that "and last month?" means something.
- **One question at a time.** A new one gives up the one before, and closing the connection stops the work on the server. A late answer to an old question is dropped.
- **It listens to silence, not to the whole time.** An answer can take half a minute. The bank gives a sign of life every ten seconds, so the client gives up after thirty seconds without one.
- **Not a chat.** The question is a heading and the newest is on top, under the field. People ask one thing and leave, and amounts are easier to compare in rows than in bubbles.

## Alternatives considered

- **Draw the sentence only.** Less to build. Rejected: then the amount on the screen is the model's.
- **A model on the phone,** as in the Swift app. It needs a recent iPhone, and Android would need another model with other answers. With the model on the server both platforms get the same one. The price is that a question leaves the phone, so the screen says who writes the words.
- **WebSocket.** Two directions, where one is needed, and one more thing to renew and to reconnect. The answer to a POST can stream too, through the client that already renews the session.
- **`EventSource`.** It cannot send a POST or a header, so the token would be in the address.

## Consequences

- The mock bank has no model. It answers from a script with the same events, so the flows run without one.
- A screen reader hears the whole answer when it is there, and not word by word.
- The words are checked for amounts, not for truth. A sentence can still say "more" where it should say "less". The figures below it are there for that.
