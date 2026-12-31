import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { formatShortDay, formatTime } from '@/core/format-date';
import type { Language } from '@/core/language';
import { Button, EmptyView, Group, ScreenContainer, ValueRow } from '@/design-system';
import { useLanguage } from '@/i18n/use-language';

import { type ErrorKind, type ErrorReport, textOf } from '../domain/error-report';
import { useErrorReports, useSavedReports } from './reports-context';

// Written out, not built from parts, so that the locale check sees every key.
const KINDS = {
  screen: 'diagnostics.kind.screen',
  crash: 'diagnostics.kind.crash',
  background: 'diagnostics.kind.background',
} as const satisfies Record<ErrorKind, string>;

const momentOf = (at: string, language: Language): string => {
  const date = new Date(at);
  return `${formatShortDay(date, language)} ${formatTime(date, language)}`;
};

function ReportRow({ report }: { report: ErrorReport }) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <ValueRow
      testID="report"
      label={t(KINDS[report.kind])}
      note={report.name}
      value={momentOf(report.at, language)}
    />
  );
}

/** What went wrong in the app, for whoever wants to send it to the people who make it. */
export function ReportsScreen() {
  const { t } = useTranslation();
  const errors = useErrorReports();
  const reports = useSavedReports();
  if (reports.length === 0) {
    return (
      <EmptyView title={t('diagnostics.empty.title')} message={t('diagnostics.empty.message')} />
    );
  }
  return (
    <ScreenContainer testID="screen-reports">
      <Group title={t('diagnostics.newest')} footer={t('diagnostics.about')}>
        {reports.map((report, index) => (
          <ReportRow key={`${report.at}-${String(index)}`} report={report} />
        ))}
      </Group>
      <Button
        testID="share-reports"
        kind="secondary"
        title={t('diagnostics.share')}
        onPress={() => {
          // The person sees all of it first, and picks who gets it. Closing the sheet is no error.
          Share.share({ message: textOf(reports) }).catch(() => undefined);
        }}
      />
      <Button
        testID="delete-reports"
        kind="secondary"
        title={t('diagnostics.delete')}
        onPress={errors.clear}
      />
    </ScreenContainer>
  );
}
