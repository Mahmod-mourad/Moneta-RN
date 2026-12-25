import { useTranslation } from 'react-i18next';

import { EmptyView, ScreenContainer } from '@/design-system';

export function HomeRoute() {
  const { t } = useTranslation();
  return (
    <ScreenContainer testID="screen-home" scrolls={false}>
      <EmptyView title={t('home.emptyTitle')} message={t('home.emptyMessage')} />
    </ScreenContainer>
  );
}
