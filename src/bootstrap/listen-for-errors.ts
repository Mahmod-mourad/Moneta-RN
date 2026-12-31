import type { ErrorReports } from '@/features/diagnostics';

/** What Hermes offers and React Native's types leave out. */
interface RejectionTracker {
  enablePromiseRejectionTracker?: (options: {
    allRejections: boolean;
    onUnhandled: (id: number, reason: unknown) => void;
  }) => void;
}

/**
 * Errors that no screen caught. The report is written first, because after a fatal one React
 * Native ends the app.
 */
export function listenForErrors(record: ErrorReports['record']): void {
  const next = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    record(isFatal === true ? 'crash' : 'background', error);
    next(error, isFatal);
  });
  // React Native follows promises in development only, where it shows them itself. In a release a
  // rejection that nobody handles would leave no sign at all.
  if (__DEV__) return;
  const hermes: RejectionTracker | null = HermesInternal;
  hermes?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, reason) => {
      record('background', reason);
    },
  });
}
