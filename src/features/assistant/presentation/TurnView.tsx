import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { isolateNumbers } from '@/core/isolate-numbers';
import { AppText, Notice, spacing, useTheme } from '@/design-system';

import type { Answer, LookUp, Problem, Turn } from '../domain/conversation';
import { useChat } from './chat-context';
import { FiguresView } from './FiguresView';
import { LOOK_UP_TEXT, PROBLEM_TEXT, withoutWords } from './texts';

function Asking({ lookUp }: { lookUp: LookUp | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const words = t(lookUp === null ? 'assistant.lookUp.start' : LOOK_UP_TEXT[lookUp]);
  return (
    <View
      accessible
      testID="assistant-asking"
      accessibilityRole="progressbar"
      accessibilityLabel={words}
      accessibilityState={{ busy: true }}
      style={styles.asking}
    >
      <ActivityIndicator color={colors.accent} />
      <AppText tone="textSecondary" style={styles.words}>
        {words}
      </AppText>
    </View>
  );
}

function Answered({ answer }: { answer: Answer }) {
  const { t } = useTranslation();
  return (
    <>
      <View style={styles.inLine}>
        {answer.text === null ? (
          <AppText testID="assistant-no-words" tone="textSecondary">
            {t(withoutWords(answer))}
          </AppText>
        ) : (
          <AppText testID="assistant-words" selectable>
            {isolateNumbers(answer.text)}
          </AppText>
        )}
      </View>
      {answer.figures.map((figures, index) => (
        <FiguresView key={index} figures={figures} />
      ))}
      {answer.hasUnreadable ? (
        <AppText variant="caption" tone="textSecondary" style={styles.inLine}>
          {t('assistant.unreadable')}
        </AppText>
      ) : null}
    </>
  );
}

function Failed({ problem, question }: { problem: Problem; question: string }) {
  const { t } = useTranslation();
  const chat = useChat();
  const again = {
    title: t('assistant.again'),
    onPress: () => {
      chat.ask(question);
    },
  };
  return (
    <Notice
      testID="assistant-problem"
      message={t(PROBLEM_TEXT[problem])}
      // Asking again does not give the bank an assistant.
      {...(problem !== 'notOffered' && { action: again })}
    />
  );
}

function Stopped() {
  const { t } = useTranslation();
  return (
    <AppText tone="textSecondary" style={styles.inLine}>
      {t('assistant.stopped')}
    </AppText>
  );
}

function Outcome({ turn: { progress, question } }: { turn: Turn }) {
  switch (progress.status) {
    case 'asking':
      return <Asking lookUp={progress.lookUp} />;
    case 'answered':
      return <Answered answer={progress.answer} />;
    case 'failed':
      return <Failed problem={progress.problem} question={question} />;
    case 'stopped':
      return <Stopped />;
  }
}

/** One question, and what came of it. */
export function TurnView({ turn }: { turn: Turn }) {
  return (
    <View testID={`assistant-turn-${String(turn.id)}`} style={styles.turn}>
      <AppText variant="title" accessibilityRole="header" style={styles.inLine}>
        {turn.question}
      </AppText>
      <Outcome turn={turn} />
    </View>
  );
}

const styles = StyleSheet.create({
  turn: { gap: spacing.md },
  // In line with the words inside the groups.
  inLine: { paddingHorizontal: spacing.md },
  asking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  words: { flexShrink: 1 },
});
