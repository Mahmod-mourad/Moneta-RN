import { createContext, type ReactNode, use, useSyncExternalStore } from 'react';

import type { ErrorReport } from '../domain/error-report';
import type { ErrorReports } from '../service/error-reports';

const ReportsContext = createContext<ErrorReports | null>(null);

export function DiagnosticsProvider(props: { errors: ErrorReports; children: ReactNode }) {
  return <ReportsContext value={props.errors}>{props.children}</ReportsContext>;
}

export function useErrorReports(): ErrorReports {
  const errors = use(ReportsContext);
  if (errors === null) throw new Error('DiagnosticsProvider is missing above');
  return errors;
}

export function useSavedReports(): readonly ErrorReport[] {
  const errors = useErrorReports();
  return useSyncExternalStore(errors.subscribe, errors.getState);
}
