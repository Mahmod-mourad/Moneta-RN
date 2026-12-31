import { router, useLocalSearchParams } from 'expo-router';

import { NotesScreen } from '@/features/transactions';

/** Opened by a link there is nothing behind it to go back to. */
const close = () => {
  if (router.canGoBack()) router.back();
  else router.replace('/transactions');
};

export function NotesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NotesScreen id={id} onDone={close} />;
}
