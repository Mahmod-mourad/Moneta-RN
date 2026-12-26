export type SqlValue = string | number | null;

export interface Reader {
  /**
   * `Row` is what the statement selects. An amount has to be selected as text, because the
   * platform hands a whole number over as a `number`.
   */
  all: <Row>(sql: string, values?: readonly SqlValue[]) => Promise<Row[]>;
}

export interface Writer extends Reader {
  run: (sql: string, values?: readonly SqlValue[]) => Promise<void>;
}

/**
 * What is saved about one person. Pieces of work run one after another, so each sees the data as
 * the one before left it. After a log out every call rejects with a `DatabaseClosedError`.
 */
export interface Database {
  read: <T>(work: (db: Reader) => Promise<T>) => Promise<T>;
  /** All of it is saved, or nothing when `work` throws. */
  write: <T>(work: (db: Writer) => Promise<T>) => Promise<T>;
}

/** Nobody is signed in, or another person is by now. */
export class DatabaseClosedError extends Error {
  constructor() {
    super('The database of this person is closed');
    // The work was given up, as with a cancelled request. It is no failure to show.
    this.name = 'AbortError';
  }
}

/** One open file. */
export interface Connection extends Writer {
  close: () => Promise<void>;
}

/** The one file that the app keeps on the phone. */
export interface DatabaseFile {
  open: () => Promise<Connection>;
  /** Rejects when it cannot, and when there is none. */
  remove: () => Promise<void>;
}
