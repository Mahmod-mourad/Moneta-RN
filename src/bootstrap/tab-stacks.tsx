import { Stack, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { Button, useTheme } from '@/design-system';
import { FilterProvider } from '@/features/transactions';

/** Each tab catches its own errors, so that the other tabs go on. */
export { ScreenFailed as ErrorBoundary } from '@/features/diagnostics';

type TitleKey = 'tabs.home' | 'tabs.transactions' | 'tabs.transfer' | 'tabs.settings';

/** Each tab has its own stack, for the platform's header: a large title on iOS, a flat bar on Android. */
function TabStack({ titleKey, children }: { titleKey: TitleKey; children?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const title = t(titleKey);
  const header =
    Platform.OS === 'ios'
      ? { headerLargeTitleEnabled: true }
      : { headerStyle: { backgroundColor: colors.background }, headerShadowVisible: false };
  // What shows behind a screen while it slides away is the same as the screen.
  const contentStyle = { backgroundColor: colors.background };
  // Given to the button, because iOS keeps the old word when the language changes under an open screen.
  const options = { title, headerBackTitle: title, contentStyle, ...header };
  return <Stack screenOptions={options}>{children}</Stack>;
}

/** For a link into a tab: its first screen lies below, so Back leads there and not out of the tab. */
export const startsAtIndex = { anchor: 'index' };

function AskButton() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Button
      testID="open-assistant"
      kind="secondary"
      isInHeader
      title={t('assistant.open')}
      onPress={() => {
        // Two quick taps open one page.
        router.navigate('/assistant');
      }}
    />
  );
}

export function HomeStack() {
  const { t } = useTranslation();
  return (
    <TabStack titleKey="tabs.home">
      <Stack.Screen name="index" options={{ headerRight: () => <AskButton /> }} />
      <Stack.Screen
        name="assistant"
        options={{ headerLargeTitleEnabled: false, title: t('assistant.title') }}
      />
    </TabStack>
  );
}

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
        <Stack.Screen
          name="notes/[id]"
          options={{ ...small, title: t('transactions.notes.screen'), presentation: 'modal' }}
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
      <Stack.Screen
        name="[id]"
        options={{ headerLargeTitleEnabled: false, title: t('transfer.sent.title') }}
      />
    </TabStack>
  );
}

export function SettingsStack() {
  const { t } = useTranslation();
  return (
    <TabStack titleKey="tabs.settings">
      <Stack.Screen
        name="reports"
        options={{ headerLargeTitleEnabled: false, title: t('diagnostics.title') }}
      />
    </TabStack>
  );
}
