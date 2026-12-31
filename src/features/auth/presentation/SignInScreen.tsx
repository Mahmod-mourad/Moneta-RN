import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { AppText, Button, ScreenContainer, spacing, TextField, useAnnounce } from '@/design-system';

import type { CredentialsProblem } from '../domain/credentials';
import { useAuth, useSessionState } from './auth-context';
import { SIGN_IN_FAILURE_TEXT, PROBLEM_TEXT } from './messages';
import { useSignInViewModel } from './use-sign-in-view-model';

const isAboutEmail = (problem: CredentialsProblem) =>
  problem === 'emptyEmail' || problem === 'invalidEmail';

function Heading() {
  const { t } = useTranslation();
  const state = useSessionState();
  const note = useAuth().isDemo ? t('auth.signIn.demo') : t('auth.signIn.note');
  const hasExpired = state.status === 'signedOut' && state.reason === 'expired';
  const expired = hasExpired ? t('auth.signIn.expired') : undefined;
  useAnnounce(expired);
  return (
    <View style={styles.related}>
      <AppText variant="largeTitle" accessibilityRole="header">
        {t('auth.signIn.title')}
      </AppText>
      <AppText tone={hasExpired ? 'textPrimary' : 'textSecondary'}>{expired ?? note}</AppText>
    </View>
  );
}

/** The words for a problem, under the field that it is about. */
function useFieldErrors(problem: CredentialsProblem | null) {
  const { t } = useTranslation();
  if (problem === null) return {};
  const words = t(PROBLEM_TEXT[problem]);
  return isAboutEmail(problem) ? { email: words } : { password: words };
}

function Fields({ model }: { model: ReturnType<typeof useSignInViewModel> }) {
  const { t } = useTranslation();
  const password = useRef<TextInputInstance>(null);
  const errors = useFieldErrors(model.problem);
  return (
    <>
      <TextField
        testID="sign-in-email"
        label={t('auth.signIn.email')}
        value={model.email}
        onChangeText={model.typeEmail}
        error={errors.email}
        tries={model.tries}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => password.current?.focus()}
      />
      <TextField
        ref={password}
        testID="sign-in-password"
        label={t('auth.signIn.password')}
        value={model.password}
        onChangeText={model.typePassword}
        error={errors.password}
        tries={model.tries}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void model.submit()}
      />
    </>
  );
}

export function SignInScreen() {
  const { t } = useTranslation();
  const model = useSignInViewModel();
  const failure = model.failure === null ? undefined : t(SIGN_IN_FAILURE_TEXT[model.failure]);
  useAnnounce(failure, model.tries);
  return (
    <ScreenContainer testID="screen-sign-in" edges={['top', 'bottom', 'left', 'right']}>
      <Heading />
      <View style={styles.fields}>
        <Fields model={model} />
      </View>
      <View style={styles.related}>
        {failure === undefined ? null : (
          <AppText testID="sign-in-failure" tone="danger" accessibilityRole="alert">
            {failure}
          </AppText>
        )}
        <Button
          testID="sign-in-submit"
          title={t('auth.signIn.submit')}
          loading={model.isBusy}
          onPress={() => void model.submit()}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  related: { gap: spacing.sm },
  fields: { gap: spacing.md },
});
