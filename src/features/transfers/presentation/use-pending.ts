import { useQuery } from '@tanstack/react-query';

import { useTransfers } from './transfers-context';
import { transfersKeys } from './transfers-keys';

/** Seconds before each next question: soon at first, then slower, about two minutes in all. */
const PAUSES = [1, 1, 2, 2, 3, 3, ...Array.from({ length: 20 }, () => 5)];

/** `false` when it was asked often enough. */
export function pauseAfter(questions: number): number | false {
  const pause = PAUSES[questions];
  return pause === undefined ? false : pause * 1000;
}

/**
 * Asks what became of a pending transfer until the bank has settled it. The questions belong to the
 * screen: they stop when it is left, when another tab is opened and when the app is.
 */
export function usePending(id: string | null): void {
  const { flow } = useTransfers();
  useQuery({
    queryKey: transfersKeys.status(id ?? ''),
    queryFn: async ({ signal }) => (await flow.refreshPending(signal))?.status ?? null,
    enabled: id !== null,
    refetchInterval: ({ state }) => pauseAfter(state.dataUpdateCount + state.errorUpdateCount),
    // Coming back to the screen starts from the first pause again.
    gcTime: 0,
  });
}
