import { useTranslation } from 'react-i18next';

import { CURRENCIES, type Currency } from '@/core/money';
import { ChoiceRow, Group, ScreenContainer } from '@/design-system';

import { useTransferAccounts } from './use-transfer-accounts';
import { useDraft } from './use-transfer-form';

const NAMES = {
  EUR: 'transfer.currencies.EUR',
  USD: 'transfer.currencies.USD',
  EGP: 'transfer.currencies.EGP',
  AED: 'transfer.currencies.AED',
  SAR: 'transfer.currencies.SAR',
} as const satisfies Record<Currency, string>;

/** What the recipient gets. One tap chooses and goes back. */
export function CurrencyScreen({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { known } = useTransferAccounts();
  const { draft, change } = useDraft(known?.accounts ?? []);
  return (
    <ScreenContainer testID="screen-currency">
      <Group title={t('transfer.form.currency')} accessibilityRole="radiogroup">
        {CURRENCIES.map((currency) => (
          <ChoiceRow
            key={currency}
            testID={`currency-${currency}`}
            label={t(NAMES[currency])}
            note={currency}
            selected={draft.currency === currency}
            onSelect={() => {
              change({ currency });
              onDone();
            }}
          />
        ))}
      </Group>
    </ScreenContainer>
  );
}
