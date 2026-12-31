import { useRouter } from 'expo-router';

import { TransferScreen } from '@/features/transfers';

export function TransferRoute() {
  const router = useRouter();
  return (
    <TransferScreen
      onCurrency={() => {
        // Two quick taps open one page.
        router.navigate('/transfer/currency');
      }}
    />
  );
}
