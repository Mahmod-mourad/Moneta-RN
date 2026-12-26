import { router } from 'expo-router';

import { FilterScreen } from '@/features/transactions';

/** Opened by a link there is nothing behind it to go back to. */
const close = () => {
  if (router.canGoBack()) router.back();
  else router.replace('/transactions');
};

export const FilterRoute = () => <FilterScreen onDone={close} />;
