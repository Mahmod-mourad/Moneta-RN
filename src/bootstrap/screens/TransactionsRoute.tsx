import { useTranslation } from 'react-i18next';

import { EmptyView, ScreenContainer } from '@/design-system';

export function TransactionsRoute() {
  const { t } = useTranslation();
  return (
    <ScreenContainer testID="screen-transactions" scrolls={false}>
      <EmptyView title={t('transactions.emptyTitle')} message={t('transactions.emptyMessage')} />
    </ScreenContainer>
  );
}
