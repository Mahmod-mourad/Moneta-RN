import { router } from 'expo-router';

import { TransactionsScreen } from '@/features/transactions';

// `navigate` and not `push`: two quick taps would open the same screen twice.
const open = (id: string) => {
  router.navigate({ pathname: '/transactions/[id]', params: { id } });
};
const filter = () => {
  router.navigate('/transactions/filter');
};

export const TransactionsRoute = () => <TransactionsScreen onOpen={open} onFilter={filter} />;
