import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, spacing, TextField, useAnnounce } from '@/design-system';
import { FAILURE_TEXT } from '@/i18n/failure-text';

import type { Readiness } from '../service/approver';
import { useFlowState, useTransfers } from './transfers-context';

const TEXT = {
  newKey: { title: 'transfer.setUp.newKey', note: 'transfer.setUp.newKeyNote' },
  keyInvalidated: { title: 'transfer.setUp.invalidated', note: 'transfer.setUp.invalidatedNote' },
} as const;

type NeedsPassword = Extract<Readiness, { status: 'needsPassword' }>;

function useProblemWords(problem: NeedsPassword['problem']): string | undefined {
  const { t } = useTranslation();
  if (problem === null) return undefined;
  return problem === 'wrongPassword' ? t('transfer.setUp.wrongPassword') : t(FAILURE_TEXT[problem]);
}

function Password({ problem }: Pick<NeedsPassword, 'problem'>) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { isBusy } = useFlowState();
  const [password, setPassword] = useState('');
  const [tries, setTries] = useState(0);
  const error = useProblemWords(problem);
  const submit = () => {
    if (password === '') return;
    setTries((count) => count + 1);
    void flow.setUpApproval(password);
  };
  return (
    <>
      <TextField
        testID="transfer-password"
        label={t('transfer.setUp.password')}
        value={password}
        onChangeText={setPassword}
        error={isBusy ? undefined : error}
        tries={tries}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button
        testID="transfer-set-up-submit"
        title={t('transfer.setUp.submit')}
        disabled={password === ''}
        loading={isBusy}
        onPress={submit}
      />
    </>
  );
}

/** The bank takes a new key only with the password. In place of "Confirm" until that is done. */
export function SetUpApproval({ readiness }: { readiness: NeedsPassword }) {
  const { t } = useTranslation();
  const words = TEXT[readiness.because];
  useAnnounce(t(words.title));
  return (
    <View testID="transfer-set-up" style={styles.setUp}>
      <View style={styles.words}>
        <AppText variant="headline" accessibilityRole="header">
          {t(words.title)}
        </AppText>
        <AppText tone="textSecondary">{t(words.note)}</AppText>
      </View>
      <Password problem={readiness.problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  setUp: { gap: spacing.md },
  words: { gap: spacing.xs },
});
