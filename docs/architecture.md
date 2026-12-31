# Architecture and system design

How the app is put together, and what happens between the screen and the bank. Each choice has its
own record in [adr/](adr/), with the option that was turned down.

## Layers

Code is grouped by feature. Inside a feature the calls go one way.

```mermaid
flowchart TB
  routes["src/app: routes only"] --> boot["src/bootstrap: wires everything"]
  boot --> P
  subgraph feature["src/features/NAME"]
    P["presentation: screens and hooks"] --> S["service: use cases"]
    S --> D["domain: rules, no framework"]
    R["data: API calls and SQL"] -.implements the port of.-> S
    R --> D
  end
  P --> DS["design-system"]
  R --> DB["database: SQLite"]
  R --> NET["packages/networking"]
  boot --> R
  boot --> NAT["modules/moneta-device and moneta-signer: Swift and Kotlin"]
```

Rules that a script checks (`pnpm arch`, `pnpm lint`):

- `domain` imports nothing but itself and `core`.
- A feature never imports another feature. `bootstrap` connects them.
- Screens never touch the database, secure storage, the network or a native module.
- Money is never a `number`. It is whole minor units in a `bigint`, with its currency.

`pnpm check:selftest` breaks each rule on purpose and fails if a check stays silent.

## One renewal for many requests

The access token is short-lived. Ten requests that fail at once must not renew it ten times, and no
request may go out in the name of the next person
([ADR 007](adr/007-one-renewal-per-session.md)).

```mermaid
sequenceDiagram
  participant A as Request A
  participant B as Request B
  participant S as Session
  participant Bank
  A->>Bank: GET with token 1
  B->>Bank: GET with token 1
  Bank-->>A: 401
  A->>S: renew
  Bank-->>B: 401
  B->>S: renew (waits for the same one)
  S->>Bank: refresh, once
  Bank-->>S: token pair 2
  S->>S: save in Keychain or Keystore, then use
  A->>Bank: repeat with token 2
  B->>Bank: repeat with token 2
```

Only a "no" from the bank ends the session. No connection, a timeout or a server error keeps it.

## Saved data: the screen reads the phone

```mermaid
flowchart LR
  Screen -- reads --> SQLite
  SQLite -- rows --> Screen
  Screen -- asks to refresh --> Service
  Service -- request --> Bank
  Bank -- page --> Service
  Service -- one transaction --> SQLite
```

There is one way to the screen, so what shows with a connection and without one cannot differ
([ADR 010](adr/010-sqlite-one-file-per-person.md)). The file belongs to one person. Logging out
deletes it.

The bank pages every account on its own. A list of all accounts could have a silent gap where one
account has sent less than the others. So the list stops at the newest of the oldest rows, and
loading more asks only the accounts that hold it back
([ADR 011](adr/011-one-list-without-holes.md)).

## App lock

```mermaid
stateDiagram-v2
  [*] --> Locked: start, lock is on
  Open --> Covered: app leaves the screen
  Covered --> Open: back within 30 seconds
  Covered --> Locked: away 30 seconds or more
  Locked --> Open: face, finger or passcode
  Locked --> SignIn: log out
```

While locked, the tabs do not exist, so a link, the back button or a screen reader finds nothing
behind the lock. The cover in the app switcher and a clock that nobody can set are native code
([ADR 009](adr/009-app-lock.md)).

## Sending money

The transfer is a state machine with ten states. One event can make a confirmed transfer, and only
that can be sent ([ADR 012](adr/012-transfer-state-machine.md)).

```mermaid
stateDiagram-v2
  [*] --> Form
  Form --> Review: a price from the bank
  Review --> Form: any edit, or Back
  Review --> Sending: face or finger, for this price
  Sending --> Review: price or balance changed, a new price
  Sending --> Refused: a clear no
  Sending --> OnItsWay: the bank has it
  Sending --> Unknown: no answer
  Unknown --> OnItsWay: found by its key
  Unknown --> Sending: not found, once more with the same key
  OnItsWay --> Done: settled, or turned down later
```

What happens after a tap on "Confirm":

```mermaid
sequenceDiagram
  participant App
  participant Phone as Key in the phone
  participant Disk
  participant Bank
  App->>Phone: sign quote, account, amount, IBAN and key
  Phone->>Phone: face or finger
  Phone-->>App: signature
  App->>Disk: save the transfer and its key
  Note over App,Disk: not saved, nothing is sent
  App->>Bank: POST /transfers
  Bank->>Bank: seen this key before? then the same answer
  Bank->>Bank: build the same bytes, check the signature
  Bank--xApp: the answer is lost
  App->>Bank: GET /transfers?idempotencyKey=
  Bank-->>App: the one transfer
  App->>Disk: delete what was saved
```

After a restart the app asks by itself, and sends again only after a tap
([ADR 013](adr/013-saved-transfer.md), [ADR 014](adr/014-unknown-outcome.md)). The key and what it
proves are in [ADR 015](adr/015-signing-module.md).

## Failures

| What happens                  | What the person sees                                                  |
| ----------------------------- | --------------------------------------------------------------------- |
| No connection                 | Saved rows, their age, and "Try again"                                |
| The bank refuses a search     | What was found stays, with its age                                    |
| A row cannot be shown exactly | It is left out, and the screen says so. An amount is never guessed    |
| The saved file is damaged     | It is thrown away and filled again from the bank                      |
| No answer to a transfer       | "It may have arrived". The form stays closed until the bank was asked |
| The transfer cannot be saved  | Nothing is sent, and the screen says so                               |
| The session ends              | The sign-in screen, with the reason                                   |
