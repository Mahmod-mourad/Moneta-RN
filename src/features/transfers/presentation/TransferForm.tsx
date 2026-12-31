import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatMoney } from '@/core/format-money';
import { AppText, Button, ChoiceRow, Group, spacing, TextField } from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';
import { useLanguage } from '@/i18n/use-language';

import type { TransferAccount } from '../service/ports';
import { FlowNotices } from './FlowNotices';
import { useFlowState } from './transfers-context';
import type { AccountsModel } from './use-transfer-accounts';
import { type FormModel, useTransferForm } from './use-transfer-form';

interface FormProps {
  form: FormModel;
}

interface FromProps extends FormProps {
  accounts: readonly TransferAccount[];
  /** Why the balances are not the ones of now. */
  oldNote: string | undefined;
}

function From({ form, accounts, oldNote }: FromProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <Group
      title={t('transfer.form.from')}
      accessibilityRole="radiogroup"
      {...(oldNote !== undefined && { footer: oldNote })}
    >
      {accounts.map((account) => (
        <ChoiceRow
          key={account.id}
          testID={`transfer-from-${account.id}`}
          label={account.name}
          note={t('transfer.form.available', { amount: formatMoney(account.balance, language) })}
          selected={form.draft.fromAccountId === account.id}
          onSelect={() => {
            form.choose(account);
          }}
        />
      ))}
    </Group>
  );
}

function AmountField({ form, onCurrency }: FormProps & { onCurrency: () => void }) {
  const { t } = useTranslation();
  const { currency, amountText } = form.draft;
  return (
    <View style={styles.amount}>
      <View style={styles.size}>
        <TextField
          testID="transfer-amount"
          label={t('transfer.form.amount')}
          value={amountText}
          onChangeText={(text) => {
            form.change({ amountText: text });
          }}
          keyboardType="decimal-pad"
          {...form.propsOf('amount')}
        />
      </View>
      {/* The same height as the label of the field, at every text size. */}
      <View>
        <AppText variant="caption" accessibilityElementsHidden importantForAccessibility="no">
          {' '}
        </AppText>
        <Button
          testID="transfer-currency"
          kind="secondary"
          title={currency}
          spokenAs={t('transfer.form.currencyIs', { currency })}
          onPress={onCurrency}
        />
      </View>
    </View>
  );
}

function Recipient({ form }: FormProps) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        testID="transfer-name"
        label={t('transfer.form.name')}
        value={form.draft.recipientName}
        onChangeText={(recipientName) => {
          form.change({ recipientName });
        }}
        autoComplete="off"
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => {
          form.goTo('iban');
        }}
        {...form.propsOf('name')}
      />
      <TextField
        testID="transfer-iban"
        label={t('transfer.form.iban')}
        value={form.draft.ibanText}
        onChangeText={(ibanText) => {
          form.change({ ibanText });
        }}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect={false}
        {...form.propsOf('iban')}
      />
    </>
  );
}

function Reference({ form }: FormProps) {
  const { t } = useTranslation();
  return (
    <TextField
      testID="transfer-reference"
      label={t('transfer.form.reference')}
      value={form.draft.reference}
      onChangeText={(reference) => {
        form.change({ reference });
      }}
      {...form.propsOf('reference')}
    />
  );
}

interface TransferFormProps {
  model: AccountsModel;
  known: { readonly accounts: readonly TransferAccount[]; readonly updatedAt: Date };
  onCurrency: () => void;
}

export function TransferForm({ model, known, onCurrency }: TransferFormProps) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const form = useTransferForm(known.accounts);
  const { failure } = model;
  // Why there is no price belongs to the tap on "Continue". Everything else is news from before.
  const isAboutPrice = useFlowState().notice?.kind === 'quoteFailed';
  return (
    <>
      {isAboutPrice ? null : <FlowNotices />}
      <From
        form={form}
        accounts={known.accounts}
        oldNote={failure === null ? undefined : words.above(failure, known.updatedAt)}
      />
      <View style={styles.fields}>
        <Recipient form={form} />
        <AmountField form={form} onCurrency={onCurrency} />
        <Reference form={form} />
      </View>
      {isAboutPrice ? <FlowNotices /> : null}
      <Button
        testID="transfer-continue"
        title={t('transfer.form.submit')}
        loading={form.isBusy}
        onPress={form.submit}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fields: { gap: spacing.md },
  amount: { flexDirection: 'row', gap: spacing.sm },
  size: { flex: 1 },
});
