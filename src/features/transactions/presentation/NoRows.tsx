import { useTranslation } from 'react-i18next';

import { EmptyView, ErrorView, LoadingView } from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';

import { ListNotices } from './ListNotices';
import type { TransactionsViewModel } from './use-transactions-view-model';

interface NoRowsProps {
  model: TransactionsViewModel;
  onOpen: (id: string) => void;
}

function Failed({ model, title }: Pick<NoRowsProps, 'model'> & { title?: string }) {
  const words = useFailureWords();
  const { failure, again } = model.source;
  // Without a known reason the answer of the bank is gone from this phone, and asking helps too.
  const { title: heading, ...rest } = words.instead(failure ?? 'unknown', title);
  return <ErrorView title={heading} {...rest} onRetry={() => void again()} />;
}

/** Nothing to list, with everything that could be the reason. */
function Empty(props: NoRowsProps & { title: string; message: string }) {
  const { model, onOpen, title, message } = props;
  const { t } = useTranslation();
  const clear = { title: t('transactions.filter.clear'), onPress: model.clearFilter };
  return (
    <EmptyView
      title={title}
      message={message}
      notices={<ListNotices model={model} onOpen={onOpen} />}
      refresh={model.pull}
      {...(model.isFiltered && { action: clear })}
    />
  );
}

function NothingFound({ model, onOpen }: NoRowsProps) {
  const { t } = useTranslation();
  const text = model.search.shown?.text ?? '';
  return (
    <Empty
      model={model}
      onOpen={onOpen}
      title={t('transactions.search.noneTitle')}
      message={t(
        model.isFiltered ? 'transactions.search.noneWithFilter' : 'transactions.search.noneMessage',
        { text },
      )}
    />
  );
}

/** In place of the list. */
export function NoRows({ model, onOpen }: NoRowsProps) {
  const { t } = useTranslation();
  switch (model.state) {
    case 'loading':
      return <LoadingView message={t('transactions.loading')} />;
    case 'searching':
      return <LoadingView message={t('transactions.search.busy')} />;
    case 'failed':
      return <Failed model={model} />;
    case 'searchFailed':
      return <Failed model={model} title={t('transactions.search.failed')} />;
    case 'nothingFound':
      return <NothingFound model={model} onOpen={onOpen} />;
    case 'noMatch':
      return (
        <Empty
          model={model}
          onOpen={onOpen}
          title={t('transactions.filter.noneTitle')}
          message={t('transactions.filter.noneMessage')}
        />
      );
    case 'noTransactions':
      return (
        <Empty
          model={model}
          onOpen={onOpen}
          title={t('transactions.emptyTitle')}
          message={t('transactions.emptyMessage')}
        />
      );
    case 'reading':
    case 'rows':
      return null;
  }
}
