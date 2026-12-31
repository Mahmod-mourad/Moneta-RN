/** The only file of the error reports that the rest of the app may import. */
import { createSavedReports, type ReportStorage } from './data/saved-reports';
import { ErrorReports, type ReportSources } from './service/error-reports';

export { DiagnosticsProvider } from './presentation/reports-context';
export { ReportsLink } from './presentation/ReportsLink';
export { ReportsScreen } from './presentation/ReportsScreen';
export { CatchErrors, ScreenFailed } from './presentation/ScreenFailed';
export type { ErrorReports } from './service/error-reports';

export const createErrorReports = ({
  storage,
  ...sources
}: Omit<ReportSources, 'saved'> & { storage: ReportStorage }): ErrorReports =>
  new ErrorReports({ ...sources, saved: createSavedReports(storage) });
