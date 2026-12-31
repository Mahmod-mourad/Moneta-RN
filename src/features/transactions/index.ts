/** The only file of Transactions that the rest of the app may import. */
import { createNotesRepository, type NotesSources } from './data/notes-repository';
import {
  createTransactionsRepository,
  type TransactionsSources,
} from './data/transactions-repository';
import { createNotes, type TransactionsWithNotes } from './service/notes';
import { type AccountSource, createTransactionsService } from './service/transactions-service';

export { FilterProvider } from './presentation/filter-context';
export { FilterScreen } from './presentation/FilterScreen';
export { NotesScreen } from './presentation/NotesScreen';
export { TransactionScreen } from './presentation/TransactionScreen';
export { transactionsKeys } from './presentation/transactions-keys';
export { TransactionsProvider } from './presentation/transactions-context';
export { TransactionsScreen } from './presentation/TransactionsScreen';
export type { AccountSource } from './service/transactions-service';

export type Transactions = TransactionsWithNotes;

export interface TransactionsPorts extends TransactionsSources, NotesSources {
  accounts: AccountSource;
  /** What the person wrote, or where it stands, is another one on this phone now. */
  onNotesChanged: () => void;
}

function later(ms: number, work: () => void): () => void {
  const timer = setTimeout(work, ms);
  return () => {
    clearTimeout(timer);
  };
}

export function createTransactions(ports: TransactionsPorts): Transactions {
  const { accounts, onNotesChanged } = ports;
  const service = createTransactionsService(createTransactionsRepository(ports), accounts);
  const notes = createNotes(createNotesRepository(ports), {
    onChanged: onNotesChanged,
    later,
    random: Math.random,
  });
  return {
    ...service,
    notes,
    refresh: (signal) => {
      // Whoever pulls the list down wants everything that is new.
      notes.sync.start();
      return service.refresh(signal);
    },
  };
}
