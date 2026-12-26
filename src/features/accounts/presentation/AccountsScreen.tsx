import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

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
import { useFailureWords } from '@/i18n/use-failure-words';
import { useLanguage } from '@/i18n/use-language';
import { useWhen } from '@/i18n/use-when';

import type { Account, AccountKind } from '../domain/account';
import type { AccountsOverview } from '../service/accounts-service';
import { type OverviewModel, useOverview } from './use-overview';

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

interface ModelProps {
  model: OverviewModel;
}

/** The last try failed, so what is under this is old. */
function OldData({ model, updatedAt }: ModelProps & { updatedAt: Date }) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const { failure, isRefreshing, retry } = model;
  if (failure === null) return null;
  return (
    <Notice
      testID="old-data"
      message={words.above(failure, updatedAt)}
      action={{ title: t('failure.retry'), onPress: retry, loading: isRefreshing }}
    />
  );
}

function Overview({ model, overview }: ModelProps & { overview: AccountsOverview }) {
  const { t } = useTranslation();
  const when = useWhen()(overview.updatedAt);
  const isNew = model.failure === null;
  return (
    <>
      <OldData model={model} updatedAt={overview.updatedAt} />
      <Total total={overview.total} />
      <Group title={t('home.accounts')} {...(isNew && { footer: t('home.updated', { when }) })}>
        {overview.accounts.map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
      </Group>
    </>
  );
}

function NoAccounts({ model, updatedAt }: ModelProps & { updatedAt: Date }) {
  const { t } = useTranslation();
  return (
    <EmptyView
      title={t('home.emptyTitle')}
      message={t('home.emptyMessage')}
      notices={<OldData model={model} updatedAt={updatedAt} />}
      refresh={model.pull}
    />
  );
}

/** Nothing is saved, or it could not be read. */
function NothingSaved({ model }: ModelProps) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const { overview, failure, isRefreshing, retry } = model;
  // The phone is still being read. That is over in a moment.
  if (overview === undefined && failure === null) return null;
  if (isRefreshing) return <LoadingView message={t('home.loading')} />;
  return <ErrorView {...words.instead(failure ?? 'unknown')} onRetry={retry} />;
}

/** The first tab: what the person has. */
export function AccountsScreen() {
  const model = useOverview();
  const { overview } = model;
  // One that cannot be read is an account too.
  const hasAccounts = overview && (overview.accounts.length > 0 || !overview.isComplete);
  if (hasAccounts) {
    return (
      <ScreenContainer testID="screen-home" refresh={model.pull}>
        <Overview model={model} overview={overview} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID="screen-home" scrolls={false}>
      {overview ? (
        <NoAccounts model={model} updatedAt={overview.updatedAt} />
      ) : (
        <NothingSaved model={model} />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // In line with the headings of the groups.
  total: { gap: spacing.xs, paddingHorizontal: spacing.md },
});
