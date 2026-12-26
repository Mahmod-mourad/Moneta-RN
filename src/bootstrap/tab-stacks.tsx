import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { useTheme } from '@/design-system';

type TitleKey = 'tabs.home' | 'tabs.transactions' | 'tabs.transfer' | 'tabs.settings';

/** Each tab has its own stack, for the platform's header: a large title on iOS, a flat bar on Android. */
function TabStack({ titleKey }: { titleKey: TitleKey }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const header =
    Platform.OS === 'ios'
      ? { headerLargeTitleEnabled: true }
      : { headerStyle: { backgroundColor: colors.background }, headerShadowVisible: false };
  // What shows behind a screen while it slides away is the same as the screen.
  const contentStyle = { backgroundColor: colors.background };
  return <Stack screenOptions={{ title: t(titleKey), contentStyle, ...header }} />;
}

/** For a link into a tab: its first screen lies below, so Back leads there and not out of the tab. */
export const startsAtIndex = { anchor: 'index' };

export const HomeStack = () => <TabStack titleKey="tabs.home" />;
export const TransactionsStack = () => <TabStack titleKey="tabs.transactions" />;
export const TransferStack = () => <TabStack titleKey="tabs.transfer" />;
export const SettingsStack = () => <TabStack titleKey="tabs.settings" />;
