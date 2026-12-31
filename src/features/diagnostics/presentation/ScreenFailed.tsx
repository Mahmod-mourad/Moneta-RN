import { Component, type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrorView } from '@/design-system';

import { useErrorReports } from './reports-context';

export interface ScreenFailedProps {
  error: Error;
  retry: () => unknown;
}

/** In place of a screen that broke while it was drawn. The tab bar and the other tabs still work. */
export function ScreenFailed({ error, retry }: ScreenFailedProps) {
  const { t } = useTranslation();
  const errors = useErrorReports();
  useEffect(() => {
    errors.record('screen', error);
  }, [errors, error]);
  return (
    <ErrorView
      title={t('diagnostics.failed.title')}
      message={t('diagnostics.failed.message')}
      retryLabel={t('diagnostics.failed.retry')}
      onRetry={() => {
        retry();
      }}
    />
  );
}

/** Around everything that has no route of its own above it, such as the lock. */
export class CatchErrors extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error('Not an error') };
  }

  override render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return (
      <ScreenFailed
        error={error}
        retry={() => {
          this.setState({ error: null });
        }}
      />
    );
  }
}
