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

/** What a test can look at and change. */
const newState = () => ({
  log: [] as string[],
  /** A statement that contains this throws `error`. */
  failOn: null as string | null,
  error: 'the disk is full',
  isOpen: false,
  opened: 0,
});

type Statement = (sql: string) => ReturnType<NodeDatabase['prepare']>;

const connectionOf = (statement: Statement, close: () => void): Connection => ({
  all: async <Row>(sql: string, values: readonly SqlValue[] = []) => {
    await Promise.resolve();
    return statement(sql).all(...values) as Row[];
  },
  run: async (sql, values = []) => {
    await Promise.resolve();
    statement(sql).run(...values);
  },
  close: () => {
    close();
    return Promise.resolve();
  },
});

/** A file that keeps its content when it is closed and opened again. */
export function createTestFile() {
  let content: NodeDatabase | null = null;
  const file = newState();
  const statement: Statement = (sql) => {
    if (content === null || !file.isOpen) throw new Error('the file is closed');
    file.log.push(sql);
    if (file.failOn !== null && sql.includes(file.failOn)) throw new Error(file.error);
    return content.prepare(sql);
  };
  const connection = connectionOf(statement, () => {
    file.isOpen = false;
  });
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
