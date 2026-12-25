/** For tests: real SQLite, the one inside Node, in memory. */
import type { Connection, DatabaseFile, SqlValue } from './database';

interface NodeDatabase {
  prepare: (sql: string) => {
    all: (...values: SqlValue[]) => unknown[];
    run: (...values: SqlValue[]) => unknown;
  };
  close: () => void;
}

const { DatabaseSync } = jest.requireActual<{
  DatabaseSync: new (path: string) => NodeDatabase;
}>('node:sqlite');

/**
 * A file that keeps its content when it is closed and opened again. Every statement is written
 * down, and one that contains `failOn` throws.
 */
export function createTestFile() {
  let content: NodeDatabase | null = null;
  const file = { log: [] as string[], failOn: null as string | null, isOpen: false, opened: 0 };
  const statement = (sql: string) => {
    if (content === null || !file.isOpen) throw new Error('the file is closed');
    file.log.push(sql);
    if (file.failOn !== null && sql.includes(file.failOn)) throw new Error('the disk is full');
    return content.prepare(sql);
  };
  const connection: Connection = {
    all: async <Row>(sql: string, values: readonly SqlValue[] = []) => {
      await Promise.resolve();
      return statement(sql).all(...values) as Row[];
    },
    run: async (sql, values = []) => {
      await Promise.resolve();
      statement(sql).run(...values);
    },
    close: () => {
      file.isOpen = false;
      return Promise.resolve();
    },
  };
  const databaseFile: DatabaseFile = {
    open: () => {
      content ??= new DatabaseSync(':memory:');
      file.isOpen = true;
      file.opened += 1;
      return Promise.resolve(connection);
    },
    remove: () => {
      content?.close();
      content = null;
      return Promise.resolve();
    },
  };
  return Object.assign(file, databaseFile, { exists: () => content !== null });
}
