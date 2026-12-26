import { createContext, type ReactNode, use } from 'react';

import type { TransactionsService } from '../service/transactions-service';

const TransactionsContext = createContext<TransactionsService | null>(null);

export function TransactionsProvider(props: {
  transactions: TransactionsService;
  children: ReactNode;
}) {
  return <TransactionsContext value={props.transactions}>{props.children}</TransactionsContext>;
}

export function useTransactions(): TransactionsService {
  const transactions = use(TransactionsContext);
  if (transactions === null) throw new Error('TransactionsProvider is missing above');
  return transactions;
}
