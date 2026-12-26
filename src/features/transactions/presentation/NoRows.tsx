import { useTranslation } from 'react-i18next';

import type { AppFailure } from '@/core/app-error';
import { EmptyView, ErrorView, LoadingView } from '@/design-system';
import { FAILURE_TEXT } from '@/i18n/failure-text';

import { activeRules } from '../domain/transaction-filter';
import type { TransactionsViewModel } from './use-transactions-view-model';

interface FailedProps {
  title: string;
  failure: AppFailure;
  onRetry: () => void;
}

function Failed({ title, failure, onRetry }: FailedProps) {
  const { t } = useTranslation();
  return (
    <ErrorView
      title={title}
      message={t(FAILURE_TEXT[failure])}
      retryLabel={t('failure.retry')}
      onRetry={onRetry}
    />
  );
}

function NoResults({ model }: { model: TransactionsViewModel }) {
  const { t } = useTranslation();
  const { search } = model;
  if (search.failure !== null) {
    const title = t('transactions.search.failed');
    return <Failed title={title} failure={search.failure} onRetry={search.retry} />;
  }
  if (search.isBusy || search.shown === null) {
    return <LoadingView message={t('transactions.search.busy')} />;
  }
  return (
    <EmptyView
      title={t('transactions.search.noneTitle')}
      message={t('transactions.search.noneMessage', { text: search.shown.text })}
    />
  );
}

function NoFeed({ model }: { model: TransactionsViewModel }) {
  const { t } = useTranslation();
  const { feed, failure, list } = model;
  const wasNeverLoaded = feed.status?.updatedAt === null;
  if (wasNeverLoaded && failure !== null && !feed.isRefreshing) {
    const retry = () => void feed.refresh();
    return <Failed title={t('failure.title')} failure={failure} onRetry={retry} />;
  }
  if (list.items === null || wasNeverLoaded) {
    return <LoadingView message={t('transactions.loading')} />;
  }
  return (
    <EmptyView title={t('transactions.emptyTitle')} message={t('transactions.emptyMessage')} />
  );
}

function NoMatch({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyView
      title={t('transactions.filter.noneTitle')}
      message={t('transactions.filter.noneMessage')}
      action={{ title: t('transactions.filter.clear'), onPress: onClear }}
    />
  );
}

/** In place of the list: loading, failed, nothing found, or nothing at all. */
export function NoRows({ model }: { model: TransactionsViewModel }) {
  if (model.search.isActive) return <NoResults model={model} />;
  const isLoaded = model.list.items !== null && model.feed.status?.updatedAt !== null;
  if (isLoaded && activeRules(model.filter) > 0) return <NoMatch onClear={model.clearFilter} />;
  return <NoFeed model={model} />;
}
