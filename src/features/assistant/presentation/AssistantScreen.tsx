import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Group,
  PressableRow,
  ScreenContainer,
  spacing,
  TextField,
  useAnnounce,
} from '@/design-system';

import { type Conversation, isAsking } from '../domain/conversation';
import { LONGEST_QUESTION } from '../domain/question';
import { useChat, useConversation } from './chat-context';
import { withoutWords } from './texts';
import { TurnView } from './TurnView';

interface FormButtonProps {
  isBusy: boolean;
  isEmpty: boolean;
  onAsk: () => void;
}

function FormButton({ isBusy, isEmpty, onAsk }: FormButtonProps) {
  const { t } = useTranslation();
  const chat = useChat();
  return isBusy ? (
    <Button
      testID="assistant-stop"
      kind="secondary"
      title={t('assistant.stop')}
      onPress={chat.stop}
    />
  ) : (
    <Button
      testID="assistant-submit"
      title={t('assistant.submit')}
      disabled={isEmpty}
      onPress={onAsk}
    />
  );
}

function AskForm({ isBusy }: { isBusy: boolean }) {
  const { t } = useTranslation();
  const chat = useChat();
  const [typed, setTyped] = useState('');
  const ask = () => {
    if (!chat.ask(typed)) return;
    setTyped('');
    Keyboard.dismiss();
  };
  return (
    <View style={styles.form}>
      <TextField
        testID="assistant-question"
        label={t('assistant.field')}
        value={typed}
        onChangeText={setTyped}
        maxLength={LONGEST_QUESTION}
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="send"
        onSubmitEditing={ask}
      />
      <FormButton isBusy={isBusy} isEmpty={typed.trim() === ''} onAsk={ask} />
      <AppText variant="caption" tone="textSecondary" style={styles.note}>
        {t('assistant.note')}
      </AppText>
    </View>
  );
}

function Examples() {
  const { t } = useTranslation();
  const chat = useChat();
  const questions = [
    t('assistant.example.dining'),
    t('assistant.example.budgets'),
    t('assistant.example.quote'),
  ];
  return (
    <Group title={t('assistant.examples')}>
      {questions.map((question, index) => (
        <PressableRow
          key={question}
          testID={`assistant-example-${String(index)}`}
          accessibilityRole="button"
          onPress={() => {
            chat.ask(question);
          }}
        >
          <AppText tone="accent" style={styles.example}>
            {question}
          </AppText>
        </PressableRow>
      ))}
    </Group>
  );
}

/** Reads the newest answer aloud when it arrives, and not again when the screen is opened later. */
function useSpokenAnswer(conversation: Conversation): void {
  const { t } = useTranslation();
  const newest = conversation[0];
  const answer = newest?.progress.status === 'answered' ? newest.progress.answer : null;
  const [seen] = useState(answer);
  const isNew = answer !== null && answer !== seen;
  useAnnounce(isNew ? (answer.text ?? t(withoutWords(answer))) : undefined, newest?.id);
}

/** Questions about the person's own money, answered by the assistant of the bank. */
export function AssistantScreen() {
  const conversation = useConversation();
  useSpokenAnswer(conversation);
  return (
    <ScreenContainer testID="screen-assistant">
      <AskForm isBusy={isAsking(conversation)} />
      {conversation.length === 0 ? <Examples /> : null}
      {conversation.map((turn) => (
        <TurnView key={turn.id} turn={turn} />
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  note: { paddingHorizontal: spacing.md },
  example: { flexShrink: 1 },
});
