import { type Connection, type Database, DatabaseClosedError, type DatabaseFile } from './database';
import { inTransaction, openFor } from './prepare';

/** The open file of one person. */
class OpenDatabase implements Database {
  private isClosed = false;
  /** Ends when everything that was asked for so far is done. */
  private queue: Promise<unknown>;

  constructor(private readonly connection: Promise<Connection>) {
    this.queue = connection.catch(() => undefined);
  }

  read: Database['read'] = (work) => this.next(work);

  write: Database['write'] = (work) =>
    this.next((db) =>
      inTransaction(db, async () => {
        const result = await work(db);
        // Logged out meanwhile: nothing of it is kept.
        this.requireOpen();
        return result;
      }),
    );

  /** Work that waits rejects. Resolves when the file is closed. */
  close = async (): Promise<void> => {
    this.isClosed = true;
    await this.queue;
    await this.connection.then(
      (db) => db.close(),
      () => undefined,
    );
  };

  private next<T>(work: (db: Connection) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => {
      this.requireOpen();
      return work(await this.connection);
    });
    this.queue = result.catch(() => undefined);
    return result;
  }

  private requireOpen(): void {
    if (this.isClosed) throw new DatabaseClosedError();
  }
}

/**
 * The saved data of whoever is signed in. There is one file, and it belongs to one person: see
 * ADR 010.
 */
export class PersonDatabase {
  private open: OpenDatabase | null = null;
  /** Files are opened, closed and removed one after another. */
  private files: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: DatabaseFile) {}

  /** Asked once at the start of a piece of work, so that all of it is about the same person. */
  current = (): Database => {
    if (this.open === null) throw new DatabaseClosedError();
    return this.open;
  };

  signedIn = (personId: string): void => {
    if (this.open !== null) return;
    const connection = this.files.then(() => openFor(this.file, personId));
    // Whoever uses it hears about a failure.
    this.files = connection.catch(() => undefined);
    this.open = new OpenDatabase(connection);
  };

  /** Forgets everything about the person. */
  signedOut = (): void => {
    const { open } = this;
    if (open === null) return;
    this.open = null;
    // When removing fails, the next person to sign in gets a new file anyway.
    this.files = open
      .close()
      .then(this.file.remove)
      .catch(() => undefined);
  };
}
