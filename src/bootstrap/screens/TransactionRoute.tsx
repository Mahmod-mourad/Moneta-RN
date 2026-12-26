import { useLocalSearchParams } from 'expo-router';

import { TransactionScreen } from '@/features/transactions';

export function TransactionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionScreen id={id} />;
}
