import { router } from 'expo-router';

import { TransactionsScreen } from '@/features/transactions';

const open = (id: string) => {
  router.push({ pathname: '/transactions/[id]', params: { id } });
};
const filter = () => {
  router.push('/transactions/filter');
};

export const TransactionsRoute = () => <TransactionsScreen onOpen={open} onFilter={filter} />;
