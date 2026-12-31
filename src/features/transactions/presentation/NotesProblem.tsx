import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceRow, Group, Notice, spacing } from '@/design-system';
import { useCategoryText } from '@/i18n/use-category-text';

import type { Annotation } from '../domain/annotation';
import type { NotesProblem } from '../service/notes-repository';
import { useNotes } from './transactions-context';

type Choice = 'mine' | 'theirs';
type Conflict = Extract<NotesProblem, { type: 'conflict' }>;

/** Everything in it, so that nobody has to guess what the other version changes. */
function useVersionText() {
  const { t } = useTranslation();
  const categoryText = useCategoryText();
  return ({ note, tags, category }: Annotation): string =>
    [
      note === '' ? t('transactions.notes.noNote') : note,
      ...(tags.length === 0 ? [] : [tags.join(t('transactions.spoken.comma'))]),
      ...(category === null ? [] : [categoryText(category)]),
    ].join('\n');
}

/** Sends the choice. When the other version changed meanwhile, the person has to look again. */
function useSettle(id: string, seenVersion: number) {
  const notes = useNotes();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [problem, setProblem] = useState<'changed' | 'failed' | null>(null);
  const keep = async () => {
    if (choice === null) return;
    setProblem(null);
    try {
      if (await notes.settle(id, choice, seenVersion)) return;
      setChoice(null);
      setProblem('changed');
    } catch {
      setProblem('failed');
    }
  };
  return { choice, setChoice, problem, keep };
}

/** Two versions of a person's own words. Choosing one deletes the other, so it takes two steps. */
function ConflictQuestion({ id, mine, theirs }: { id: string } & Omit<Conflict, 'type'>) {
  const { t } = useTranslation();
  const textOf = useVersionText();
  const { choice, setChoice, problem, keep } = useSettle(id, theirs.version);
  const row = (version: Choice, annotation: Annotation) => (
    <ChoiceRow
      testID={`version-${version}`}
      label={t(version === 'mine' ? 'transactions.notes.mine' : 'transactions.notes.theirs')}
      note={textOf(annotation)}
      selected={choice === version}
      onSelect={() => {
        setChoice(version);
      }}
    />
  );
  return (
    <View testID="notes-conflict" style={styles.question}>
      {problem === 'changed' ? <Notice message={t('transactions.notes.changedAgain')} /> : null}
      <Group
        title={t('transactions.notes.question')}
        footer={t('transactions.notes.questionNote')}
        accessibilityRole="radiogroup"
      >
        {row('mine', mine)}
        {row('theirs', theirs)}
      </Group>
      {problem === 'failed' ? (
        <AppText tone="danger" accessibilityRole="alert">
          {t('transactions.notes.notSaved')}
        </AppText>
      ) : null}
      <Button
        testID="keep-version"
        title={t('transactions.notes.keep')}
        disabled={choice === null}
        onPress={() => void keep()}
      />
    </View>
  );
}

/** The bank will not take it as it is. It can be sent once more, or given up. */
function Refused({ id }: { id: string }) {
  const { t } = useTranslation();
  const notes = useNotes();
  return (
    <View testID="notes-refused" style={styles.refused}>
      <Notice
        message={t('transactions.notes.refused')}
        action={{ title: t('failure.retry'), onPress: () => void notes.retry(id) }}
      />
      <Button
        testID="discard-notes"
        kind="secondary"
        title={t('transactions.notes.discard')}
        onPress={() => void notes.discard(id)}
      />
    </View>
  );
}

export function NotesProblemView({ id, problem }: { id: string; problem: NotesProblem }) {
  if (problem.type === 'refused') return <Refused id={id} />;
  return <ConflictQuestion id={id} mine={problem.mine} theirs={problem.theirs} />;
}

const styles = StyleSheet.create({
  question: { gap: spacing.md },
  refused: { gap: spacing.xs },
});
