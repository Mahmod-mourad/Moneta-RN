import { useLocalSearchParams } from 'expo-router';

import { SentTransferScreen } from '@/features/transfers';

export function SentTransferRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SentTransferScreen key={id} id={id} />;
}
