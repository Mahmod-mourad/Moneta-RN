import { createContext, type ReactNode, use } from 'react';

import type { Notes, TransactionsWithNotes } from '../service/notes';
import type { TransactionsService } from '../service/transactions-service';

const TransactionsContext = createContext<TransactionsWithNotes | null>(null);

export function TransactionsProvider(props: {
  transactions: TransactionsWithNotes;
  children: ReactNode;
}) {
  return <TransactionsContext value={props.transactions}>{props.children}</TransactionsContext>;
}

function useFeature(): TransactionsWithNotes {
  const transactions = use(TransactionsContext);
  if (transactions === null) throw new Error('TransactionsProvider is missing above');
  return transactions;
}

export const useTransactions = (): TransactionsService => useFeature();
export const useNotes = (): Notes => useFeature().notes;
