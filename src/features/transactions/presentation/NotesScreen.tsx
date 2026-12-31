import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import {
  AppText,
  Button,
  ChoiceRow,
  EmptyView,
  ErrorView,
  Group,
  ScreenContainer,
  TextField,
} from '@/design-system';
import { useCategoryText } from '@/i18n/use-category-text';
import { useFailureWords } from '@/i18n/use-failure-words';

import { type Annotation, clean, isSame, LONGEST_NOTE } from '../domain/annotation';
import { CATEGORIES } from '../domain/transaction';
import type { TransactionNotes } from '../service/notes-repository';
import { TagsField } from './TagsField';
import { useNotes } from './transactions-context';
import { useTransactionNotes } from './use-notes';

function CategoryChoice(props: {
  chosen: string | null;
  bankCategory: string;
  onChoose: (category: string | null) => void;
}) {
  const { chosen, bankCategory, onChoose } = props;
  const { t } = useTranslation();
  const textOf = useCategoryText();
  const choices = [null, ...CATEGORIES.filter((category) => category !== bankCategory)];
  return (
    <Group title={t('transactions.details.category')} accessibilityRole="radiogroup">
      {choices.map((category) => (
        <ChoiceRow
          key={category ?? 'bank'}
          testID={`category-${category ?? 'bank'}`}
          label={textOf(category ?? bankCategory)}
          {...(category === null && { note: t('transactions.notes.fromBank') })}
          // The bank's own word can also be chosen by hand, on another phone.
          selected={chosen === category || (category === null && chosen === bankCategory)}
          onSelect={() => {
            onChoose(category);
          }}
        />
      ))}
    </Group>
  );
}

interface HeaderProps {
  isChanged: boolean;
  onSave: () => void;
  onCancel: () => void;
}

/** On Android the arrow of the header leaves without saving. A sheet of iOS has none. */
function EditorHeader({ isChanged, onSave, onCancel }: HeaderProps) {
  const { t } = useTranslation();
  const look = { kind: 'secondary', isInHeader: true } as const;
  const save = () => (
    <Button testID="save-notes" title={t('transactions.notes.save')} onPress={onSave} {...look} />
  );
  const cancel = () => (
    <Button
      testID="cancel-notes"
      title={t('transactions.notes.cancel')}
      onPress={onCancel}
      {...look}
    />
  );
  return (
    <Stack.Screen
      options={{
        // Pulled down by accident, the sheet would take the words with it.
        gestureEnabled: !isChanged,
        headerRight: save,
        ...(Platform.OS === 'ios' && { headerLeft: cancel }),
      }}
    />
  );
}

interface EditorProps {
  id: string;
  /** What was there when the screen opened. A change that arrives later is not the person's. */
  found: TransactionNotes;
  onDone: () => void;
}

function useDraft({ id, found, onDone }: EditorProps) {
  const notes = useNotes();
  const [seen] = useState(found.shown);
  const [draft, setDraft] = useState<Annotation>(seen);
  const [typedTag, setTypedTag] = useState('');
  const [hasFailed, setHasFailed] = useState(false);
  // Whoever types a tag and presses Save means that tag too.
  const result = clean({ ...draft, tags: [...draft.tags, typedTag] });
  return {
    draft,
    change: (part: Partial<Annotation>) => {
      setDraft((before) => ({ ...before, ...part }));
    },
    typedTag,
    setTypedTag,
    isChanged: !isSame(result, seen),
    hasFailed,
    save: async () => {
      setHasFailed(false);
      try {
        await notes.save(id, seen, result);
        onDone();
      } catch {
        setHasFailed(true);
      }
    },
  };
}

function Editor(props: EditorProps) {
  const { t } = useTranslation();
  const { draft, change, typedTag, setTypedTag, isChanged, hasFailed, save } = useDraft(props);
  return (
    <ScreenContainer testID="screen-notes">
      <EditorHeader isChanged={isChanged} onSave={() => void save()} onCancel={props.onDone} />
      {hasFailed ? (
        <AppText tone="danger" accessibilityRole="alert">
          {t('transactions.notes.notSaved')}
        </AppText>
      ) : null}
      <TextField
        testID="note"
        label={t('transactions.notes.note')}
        value={draft.note}
        onChangeText={(note) => {
          change({ note });
        }}
        multiline
        maxLength={LONGEST_NOTE}
      />
      <TagsField
        tags={draft.tags}
        onChange={(tags) => {
          change({ tags });
        }}
        typed={typedTag}
        onType={setTypedTag}
      />
      <CategoryChoice
        chosen={draft.category}
        bankCategory={props.found.bankCategory}
        onChoose={(category) => {
          change({ category });
        }}
      />
    </ScreenContainer>
  );
}

/** Opened by the id alone, like the transaction. */
export function NotesScreen({ id, onDone }: { id: string; onDone: () => void }) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const { found, failure, retry } = useTransactionNotes(id);
  if (found) return <Editor key={id} id={id} found={found} onDone={onDone} />;
  return (
    <ScreenContainer testID="screen-notes" scrolls={false}>
      {failure === null ? null : <ErrorView {...words.instead(failure)} onRetry={retry} />}
      {found === null && failure === null ? (
        <EmptyView
          title={t('transactions.details.missingTitle')}
          message={t('transactions.details.missingMessage')}
        />
      ) : null}
    </ScreenContainer>
  );
}
