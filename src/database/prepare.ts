import type { Connection, DatabaseFile, Writer } from './database';
import { MIGRATIONS } from './migrations';

/** Runs `work`, and takes back what it wrote when it throws. */
export async function inTransaction<T>(db: Writer, work: () => Promise<T>): Promise<T> {
  await db.run('BEGIN IMMEDIATE');
  try {
    const result = await work();
    await db.run('COMMIT');
    return result;
  } catch (error) {
    // SQLite may have taken it back by itself, as it does on a full phone. What went wrong first
    // is what counts.
    await db.run('ROLLBACK').catch(() => undefined);
    throw error;
  }
}

async function versionOf(db: Writer): Promise<number> {
  const [row] = await db.all<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** The first table of all, so that a file is never without an owner. */
async function createFor(db: Writer, personId: string): Promise<void> {
  await db.run('CREATE TABLE owner (person_id TEXT PRIMARY KEY) STRICT');
  await db.run('INSERT INTO owner VALUES (?)', [personId]);
}

async function isOwnedBy(db: Writer, personId: string): Promise<boolean> {
  const rows = await db.all<{ person_id: string }>('SELECT person_id FROM owner');
  return rows.length === 1 && rows[0]?.person_id === personId;
}

type Migrations = typeof MIGRATIONS;

/** Throws when the file is not for this person or this version of the app. */
async function prepare(db: Writer, personId: string, migrations: Migrations): Promise<void> {
  const version = await versionOf(db);
  if (version > migrations.length) throw new Error('The file is from a newer version of the app');
  if (version > 0 && !(await isOwnedBy(db, personId))) throw new Error('Somebody else owns it');
  // Nothing is written, so what is saved can be read on a phone that is full.
  if (version === migrations.length) return;
  await inTransaction(db, async () => {
    if (version === 0) await createFor(db, personId);
    for (const statement of migrations.slice(version).flat()) await db.run(statement);
    await db.run(`PRAGMA user_version = ${String(migrations.length)}`);
  });
}

async function openPrepared(
  file: DatabaseFile,
  personId: string,
  migrations: Migrations,
): Promise<Connection> {
  const connection = await file.open();
  try {
    await prepare(connection, personId, migrations);
    return connection;
  } catch (error) {
    await connection.close();
    throw error;
  }
}

/**
 * Opens the file for a person. One that cannot be used is removed and started again, because the
 * bank has everything that is in it. That also removes what a person left behind when the app was
 * killed while they logged out.
 */
export async function openFor(
  file: DatabaseFile,
  personId: string,
  migrations: Migrations = MIGRATIONS,
): Promise<Connection> {
  try {
    return await openPrepared(file, personId, migrations);
  } catch {
    // When it cannot go, opening it fails again for the same reason.
    await file.remove().catch(() => undefined);
    return openPrepared(file, personId, migrations);
  }
}
