import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design-system';
import { colors } from '@/design-system/tokens';

/**
 * SF Symbols only for now: the Material icons of Android come from `expo-symbols`, which is not
 * installed yet, so the Android tabs show their names alone.
 */
const TABS = [
  { name: '(home)', id: 'tab-home', label: 'tabs.home', sf: 'house' },
  { name: 'transactions', id: 'tab-transactions', label: 'tabs.transactions', sf: 'list.bullet' },
  { name: 'transfer', id: 'tab-transfer', label: 'tabs.transfer', sf: 'arrow.left.arrow.right' },
  { name: 'settings', id: 'tab-settings', label: 'tabs.settings', sf: 'gearshape' },
] as const;

export function AppTabs({ direction }: { direction: 'ltr' | 'rtl' }) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  return (
    <NativeTabs
      tintColor={colors[scheme].accent}
      // On iOS the native tab bar follows the direction of the phone, not the one React Native
      // was forced into, so it has to be told. The prop may change in a minor version of the SDK.
      unstable_nativeProps={{ direction }}
    >
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name} testID={tab.id}>
          <NativeTabs.Trigger.Icon sf={tab.sf} />
          <NativeTabs.Trigger.Label>{t(tab.label)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
