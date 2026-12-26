import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { AppFailure } from '@/core/app-error';
import {
  AmountLabel,
  AppText,
  EmptyView,
  ErrorView,
  Group,
  LoadingView,
  Notice,
  ScreenContainer,
  spacing,
  ValueRow,
} from '@/design-system';
import { FAILURE_TEXT } from '@/i18n/failure-text';
import { useLanguage } from '@/i18n/use-language';
import { useWhen } from '@/i18n/use-when';

import type { Account, AccountKind } from '../domain/account';
import type { AccountsOverview } from '../service/accounts-service';
import { useOverview } from './use-overview';

const KIND_TEXT = {
  current: 'home.kind.current',
  savings: 'home.kind.savings',
  travel: 'home.kind.travel',
  other: 'home.kind.other',
} as const satisfies Record<AccountKind, string>;

function Total({ total }: Pick<AccountsOverview, 'total'>) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <View accessible testID="total" style={styles.total}>
      <AppText tone="textSecondary">{t('home.total')}</AppText>
      {total === null ? null : <AmountLabel kind="total" money={total} language={language} />}
      <AppText variant="caption" tone="textSecondary">
        {t(total === null ? 'home.noTotal' : 'home.rateNote')}
      </AppText>
    </View>
  );
}

function AccountRow({ account }: { account: Account }) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <ValueRow
      testID={`account-${account.id}`}
      label={account.name}
      note={t(KIND_TEXT[account.kind])}
      value={<AmountLabel money={account.balance} language={language} />}
    />
  );
}

function Overview({ overview, isOld }: { overview: AccountsOverview; isOld: boolean }) {
  const { t } = useTranslation();
  const when = useWhen()(overview.updatedAt);
  return (
    <>
      {isOld ? <Notice testID="old-data" message={t('failure.old', { when })} /> : null}
      <Total total={overview.total} />
      <Group title={t('home.accounts')} {...(!isOld && { footer: t('home.updated', { when }) })}>
        {overview.accounts.map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
      </Group>
    </>
  );
}

/** Nothing to show: still loading, failed, or a person without accounts. */
function Nothing(props: { failure: AppFailure | null; isBusy: boolean; retry: () => void }) {
  const { failure, isBusy, retry } = props;
  const { t } = useTranslation();
  if (isBusy) return <LoadingView message={t('home.loading')} />;
  if (failure === null) {
    return <EmptyView title={t('home.emptyTitle')} message={t('home.emptyMessage')} />;
  }
  return (
    <ErrorView
      title={t('failure.title')}
      message={t(FAILURE_TEXT[failure])}
      retryLabel={t('failure.retry')}
      onRetry={retry}
    />
  );
}

/** The first tab: what the person has. */
export function AccountsScreen() {
  const { overview, failure, isBusy, retry, pull } = useOverview();
  const isEmpty = overview === null || (overview.accounts.length === 0 && overview.isComplete);
  if (isEmpty) {
    return (
      <ScreenContainer testID="screen-home" scrolls={false}>
        <Nothing failure={failure} isBusy={isBusy} retry={retry} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID="screen-home" refresh={pull}>
      <Overview overview={overview} isOld={failure !== null} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // In line with the headings of the groups.
  total: { gap: spacing.xs, paddingHorizontal: spacing.md },
});
