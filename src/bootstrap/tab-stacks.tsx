import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { useTheme } from '@/design-system';
import { FilterProvider } from '@/features/transactions';

type TitleKey = 'tabs.home' | 'tabs.transactions' | 'tabs.transfer' | 'tabs.settings';

/** Each tab has its own stack, for the platform's header: a large title on iOS, a flat bar on Android. */
function TabStack({ titleKey, children }: { titleKey: TitleKey; children?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const header =
    Platform.OS === 'ios'
      ? { headerLargeTitleEnabled: true }
      : { headerStyle: { backgroundColor: colors.background }, headerShadowVisible: false };
  // What shows behind a screen while it slides away is the same as the screen.
  const contentStyle = { backgroundColor: colors.background };
  return <Stack screenOptions={{ title: t(titleKey), contentStyle, ...header }}>{children}</Stack>;
}

/** For a link into a tab: its first screen lies below, so Back leads there and not out of the tab. */
export const startsAtIndex = { anchor: 'index' };

export const HomeStack = () => <TabStack titleKey="tabs.home" />;

export function TransactionsStack() {
  const { t } = useTranslation();
  const small = { headerLargeTitleEnabled: false };
  return (
    <FilterProvider>
      <TabStack titleKey="tabs.transactions">
        <Stack.Screen
          name="filter"
          options={{ ...small, title: t('transactions.filter.title'), presentation: 'modal' }}
        />
        <Stack.Screen name="[id]" options={{ ...small, title: t('transactions.details.title') }} />
      </TabStack>
    </FilterProvider>
  );
}

export function TransferStack() {
  const { t } = useTranslation();
  return (
    <TabStack titleKey="tabs.transfer">
      <Stack.Screen
        name="currency"
        options={{
          headerLargeTitleEnabled: false,
          title: t('transfer.form.currency'),
          presentation: 'modal',
        }}
      />
    </TabStack>
  );
}

export const SettingsStack = () => <TabStack titleKey="tabs.settings" />;
