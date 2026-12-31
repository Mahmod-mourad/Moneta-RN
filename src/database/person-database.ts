import { type Connection, type Database, DatabaseClosedError, type DatabaseFile } from './database';
import { inTransaction, openFor } from './prepare';

/** In SQLite's own words, which are the same on every phone. */
const isDamage = (error: unknown): error is Error =>
  error instanceof Error && error.message.includes('database disk image is malformed');

/** The open file of one person. */
class OpenDatabase implements Database {
  /** Why it was closed. Work that comes later, or still waits, rejects with this. */
  private end: Error | null = null;
  /** Ends when everything that was asked for so far is done. */
  private queue: Promise<unknown>;

  constructor(
    private readonly connection: Promise<Connection>,
    private readonly onDamage: (error: Error) => void,
  ) {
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

  /** Resolves when the work before it is done and the file is closed. */
  close = async (reason: Error): Promise<void> => {
    this.end = reason;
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
    this.queue = result.catch((error: unknown) => {
      if (isDamage(error) && this.end === null) this.onDamage(error);
    });
    return result;
  }

  private requireOpen(): void {
    if (this.end !== null) throw this.end;
  }
}

/**
 * The saved data of whoever is signed in. There is one file, and it belongs to one person: see
 * ADR 010.
 */
export class PersonDatabase {
  private personId: string | null = null;
  private open: OpenDatabase | null = null;
  /** Files are opened, closed and removed one after another. */
  private files: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: DatabaseFile) {}

  /** Asked once at the start of a piece of work, so that all of it is about the same person. */
  current = (): Database => {
    if (this.personId === null) throw new DatabaseClosedError();
    this.open ??= this.openFor(this.personId);
    return this.open;
  };

  signedIn = (personId: string): void => {
    if (this.personId === personId) return;
    if (this.personId !== null) this.signedOut();
    this.personId = personId;
    // Before the first screen asks for it.
    this.current();
  };

  /**
   * Forgets everything about the person. To be called at a start without anybody too: the app can
   * have been killed while somebody logged out.
   */
  signedOut = (): void => {
    this.personId = null;
    this.startAgain(new DatabaseClosedError());
  };

  /**
   * The bank ended the session. The file stays, closed, for edits that the bank does not have. When
   * somebody else signs in next, `openFor` removes it.
   */
  sessionEnded = (): void => {
    this.personId = null;
    this.files = this.open?.close(new DatabaseClosedError()) ?? this.files;
    this.open = null;
  };

  /** When the file cannot be removed, `openFor` finds that it belongs to somebody else. */
  private startAgain(reason: Error): void {
    const before = this.open?.close(reason) ?? this.files;
    this.open = null;
    this.files = before.then(this.file.remove).catch(() => undefined);
  }

  private openFor(personId: string): OpenDatabase {
    const connection = this.files.then(() => openFor(this.file, personId));
    const open = new OpenDatabase(connection, (damage) => {
      // The bank has everything that was in it.
      this.startAgain(damage);
    });
    this.files = connection.catch(() => {
      // Whoever uses it hears about the failure. The next piece of work tries again.
      if (this.open === open) this.open = null;
    });
    return open;
  }
}
