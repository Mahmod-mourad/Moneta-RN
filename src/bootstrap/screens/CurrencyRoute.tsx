import { router } from 'expo-router';

import { CurrencyScreen } from '@/features/transfers';

/** Opened by a link there is nothing behind it to go back to. */
const close = () => {
  if (router.canGoBack()) router.back();
  else router.replace('/transfer');
};

export const CurrencyRoute = () => <CurrencyScreen onDone={close} />;
