import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import type { Direction } from '@/core/language';
import { colors, useTheme } from '@/design-system';
import { useHasOpenTransfer } from '@/features/transfers';

/**
 * `sf` are Apple's symbols and `md` Material's. iOS marks the open tab with the filled one,
 * Android with a shape behind the icon.
 */
const TABS = [
  {
    name: '(home)',
    label: 'tabs.home',
    sf: { default: 'house', selected: 'house.fill' },
    md: 'home',
  },
  {
    name: 'transactions',
    label: 'tabs.transactions',
    sf: { default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' },
    md: 'receipt_long',
  },
  {
    name: 'transfer',
    label: 'tabs.transfer',
    sf: 'arrow.left.arrow.right',
    md: 'swap_horiz',
  },
  {
    name: 'settings',
    label: 'tabs.settings',
    sf: { default: 'gearshape', selected: 'gearshape.fill' },
    md: 'settings',
  },
] as const;

/** On the tab with a transfer that has no answer yet. */
const ONE = '1';

export function AppTabs({ direction }: { direction: Direction }) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  const hasOpenTransfer = useHasOpenTransfer();
  return (
    <NativeTabs
      tintColor={colors[scheme].accent}
      // A hidden tab does no work: it asks the bank for nothing until it is opened, and comes back
      // as it was left.
      activityEnabled
      // Material hides the names of the other tabs when there are four or more.
      labelVisibilityMode="labeled"
      // The iOS tab bar follows the phone's direction unless it is told another one. The prop may
      // change in a minor version of the SDK.
      unstable_nativeProps={{ direction }}
    >
      {TABS.map((tab) => (
        <NativeTabs.Trigger
          key={tab.name}
          name={tab.name}
          // Alone, the mark is read as a number of something.
          {...(tab.name === 'transfer' && hasOpenTransfer
            ? { accessibilityLabel: t('tabs.transferOpen') }
            : {})}
        >
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{t(tab.label)}</NativeTabs.Trigger.Label>
          {/* Left out, because `hidden` does nothing for a mark with a text. */}
          {tab.name === 'transfer' && hasOpenTransfer ? (
            <NativeTabs.Trigger.Badge>{ONE}</NativeTabs.Trigger.Badge>
          ) : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
