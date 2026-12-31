import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Group, Notice, PressableRow, spacing, ValueRow } from '@/design-system';

import type { TransactionNotes } from '../service/notes-repository';
import { NotesProblemView } from './NotesProblem';
import { useTransactionNotes } from './use-notes';

/** A note can have many lines, so it goes under its name and not beside it. */
function NoteText({ note }: { note: string }) {
  const { t } = useTranslation();
  return (
    <View accessible testID="shown-note" style={styles.note}>
      <AppText variant="caption" tone="textSecondary">
        {t('transactions.notes.note')}
      </AppText>
      <AppText>{note}</AppText>
    </View>
  );
}

function Written({ found, onEdit }: { found: TransactionNotes; onEdit: () => void }) {
  const { t } = useTranslation();
  const { note, tags, category } = found.shown;
  const isEmpty = note === '' && tags.length === 0 && category === null;
  const footer = found.isPending ? 'transactions.notes.pending' : 'transactions.notes.saved';
  return (
    <Group
      testID="notes"
      title={t('transactions.notes.title')}
      {...(isEmpty && !found.isPending ? {} : { footer: t(footer) })}
    >
      {note === '' ? null : <NoteText note={note} />}
      {tags.length === 0 ? null : (
        <ValueRow
          testID="shown-tags"
          label={t('transactions.notes.tags')}
          value={tags.join(t('transactions.spoken.comma'))}
        />
      )}
      <PressableRow testID="edit-notes" accessibilityRole="button" onPress={onEdit}>
        <AppText tone="accent">
          {t(isEmpty ? 'transactions.notes.add' : 'transactions.notes.edit')}
        </AppText>
      </PressableRow>
    </Group>
  );
}

/** What the person wrote on a transaction, where it stands, and what they have to decide. */
export function NotesGroup({ id, onEdit }: { id: string; onEdit: () => void }) {
  const { t } = useTranslation();
  const { found, failure, retry } = useTransactionNotes(id);
  if (failure !== null) {
    return (
      <Notice
        message={t('transactions.notes.unreadable')}
        action={{ title: t('failure.retry'), onPress: retry }}
      />
    );
  }
  if (!found) return null;
  // While there is a question, both versions are in it. A third one beside them would confuse.
  if (found.problem?.type === 'conflict')
    return <NotesProblemView id={id} problem={found.problem} />;
  return (
    <>
      {found.problem === null ? null : <NotesProblemView id={id} problem={found.problem} />}
      <Written found={found} onEdit={onEdit} />
    </>
  );
}

const styles = StyleSheet.create({
  note: { gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
});
