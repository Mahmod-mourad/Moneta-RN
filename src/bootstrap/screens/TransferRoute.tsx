import { useTranslation } from 'react-i18next';

import { EmptyView, ScreenContainer } from '@/design-system';

export function TransferRoute() {
  const { t } = useTranslation();
  return (
    <ScreenContainer testID="screen-transfer" scrolls={false}>
      <EmptyView title={t('transfer.emptyTitle')} message={t('transfer.emptyMessage')} />
    </ScreenContainer>
  );
}
