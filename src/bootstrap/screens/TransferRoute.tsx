import { useIsFocused, useRouter } from 'expo-router';

import { TransferScreen } from '@/features/transfers';

export function TransferRoute() {
  const router = useRouter();
  const isInFront = useIsFocused();
  return (
    <TransferScreen
      isInFront={isInFront}
      onCurrency={() => {
        // Two quick taps open one page.
        router.navigate('/transfer/currency');
      }}
    />
  );
}
