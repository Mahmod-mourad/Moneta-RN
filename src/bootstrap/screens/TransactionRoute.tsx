import { router, useLocalSearchParams } from 'expo-router';

import { TransactionScreen } from '@/features/transactions';

const edit = (id: string) => {
  // Two quick taps open one page.
  router.navigate({ pathname: '/transactions/notes/[id]', params: { id } });
};

export function TransactionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionScreen id={id} onEdit={edit} />;
}
