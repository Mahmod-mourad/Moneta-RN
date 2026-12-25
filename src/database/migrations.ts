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
];
