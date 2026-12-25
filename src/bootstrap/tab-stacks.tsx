import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

/** Large titles are an iOS habit. */
const largeTitle = Platform.OS === 'ios';

type TitleKey = 'tabs.home' | 'tabs.transactions' | 'tabs.transfer';

/** Each tab has its own stack, for the platform's header and title. */
function TabStack({ titleKey }: { titleKey: TitleKey }) {
  const { t } = useTranslation();
  return <Stack screenOptions={{ title: t(titleKey), headerLargeTitleEnabled: largeTitle }} />;
}

export const HomeStack = () => <TabStack titleKey="tabs.home" />;
export const TransactionsStack = () => <TabStack titleKey="tabs.transactions" />;
export const TransferStack = () => <TabStack titleKey="tabs.transfer" />;
export function SettingsStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ title: t('tabs.settings'), headerLargeTitleEnabled: largeTitle }}>
      <Stack.Screen name="index" />
      <Stack.Screen
        name="gallery"
        options={{ title: t('gallery.title'), headerLargeTitleEnabled: false }}
      />
    </Stack>
  );
}
