/**
 * Every version of the tables, oldest first. A phone runs those it has not had yet. One that was
 * released never changes: a new one is added below it.
 *
 * Amounts are whole minor units and times are milliseconds since 1970.
 */
export const MIGRATIONS: readonly (readonly string[])[] = [
  [
    `CREATE TABLE accounts (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      balance_minor INTEGER NOT NULL,
      currency TEXT NOT NULL
    ) STRICT`,
    // One row, so that "has no accounts" differs from "never asked".
    `CREATE TABLE accounts_answer (
      only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
      updated_at INTEGER NOT NULL,
      is_complete INTEGER NOT NULL
    ) STRICT`,
  ],
  [
    `CREATE TABLE transactions (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      booked_at INTEGER NOT NULL,
      description TEXT NOT NULL,
      merchant TEXT NOT NULL,
      category TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      currency TEXT NOT NULL
    ) STRICT`,
    // For the feed, and for the list of one account. Both are read from the newest row on.
    'CREATE INDEX transactions_newest ON transactions (booked_at DESC, id DESC)',
    `CREATE INDEX transactions_of_account
      ON transactions (account_id, booked_at DESC, id DESC)`,
    // How far back the saved rows of each account reach.
    `CREATE TABLE feed_windows (
      account_id TEXT PRIMARY KEY,
      next_cursor TEXT,
      oldest_booked_at INTEGER,
      has_skipped INTEGER NOT NULL,
      refreshed_at INTEGER NOT NULL
    ) STRICT`,
    // What the bank found for one search. Among the saved rows they would look like the feed.
    `CREATE TABLE found (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      booked_at INTEGER NOT NULL,
      description TEXT NOT NULL,
      merchant TEXT NOT NULL,
      category TEXT NOT NULL,
      amount_minor INTEGER NOT NULL,
      currency TEXT NOT NULL
    ) STRICT`,
    `CREATE TABLE search_answer (
      only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
      text TEXT NOT NULL,
      is_cut INTEGER NOT NULL
    ) STRICT`,
  ],
];
