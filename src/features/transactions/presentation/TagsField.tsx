import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Group,
  IconButton,
  minTouchTarget,
  spacing,
  TextField,
} from '@/design-system';

import { cleanTag, hasTag, LONGEST_TAG, MOST_TAGS } from '../domain/annotation';

function TagRow({ tag, onRemove }: { tag: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <View testID={`tag-${tag}`} style={styles.row}>
      <AppText style={styles.tag}>{tag}</AppText>
      <IconButton
        name={{ ios: 'xmark.circle.fill', android: 'cancel' }}
        label={t('transactions.notes.removeTag', { tag })}
        onPress={onRemove}
      />
    </View>
  );
}

export interface TagsFieldProps {
  tags: readonly string[];
  onChange: (tags: readonly string[]) => void;
  /** What is in the field and is no tag yet. The screen saves that too. */
  typed: string;
  onType: (text: string) => void;
}

function NewTag({ tags, onChange, typed, onType }: TagsFieldProps) {
  const { t } = useTranslation();
  const [tries, setTries] = useState(0);
  const tag = cleanTag(typed);
  const add = () => {
    if (hasTag(tags, tag)) setTries((count) => count + 1);
    else if (tag !== '') {
      onChange([...tags, tag]);
      onType('');
    }
  };
  return (
    <>
      <TextField
        testID="new-tag"
        label={t('transactions.notes.newTag')}
        value={typed}
        onChangeText={(text) => {
          setTries(0);
          onType(text);
        }}
        maxLength={LONGEST_TAG}
        autoCapitalize="none"
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={add}
        tries={tries}
        error={tries > 0 ? t('transactions.notes.tagThere', { tag }) : undefined}
      />
      <Button
        testID="add-tag"
        kind="secondary"
        title={t('transactions.notes.addTag')}
        disabled={tag === ''}
        onPress={add}
      />
    </>
  );
}

/** The tags, and a field for the next one while there is room. */
export function TagsField(props: TagsFieldProps) {
  const { tags, onChange } = props;
  const { t } = useTranslation();
  const rows = tags.map((tag) => (
    <TagRow
      key={tag}
      tag={tag}
      onRemove={() => {
        onChange(tags.filter((other) => other !== tag));
      }}
    />
  ));
  return (
    <View style={styles.field}>
      {rows.length === 0 ? null : <Group title={t('transactions.notes.tags')}>{rows}</Group>}
      {tags.length < MOST_TAGS ? (
        <NewTag {...props} />
      ) : (
        <AppText variant="caption" tone="textSecondary" style={styles.full}>
          {t('transactions.notes.tagsFull', { count: MOST_TAGS })}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  full: { paddingHorizontal: spacing.md },
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: spacing.md,
    paddingEnd: spacing.xs,
  },
  tag: { flex: 1 },
});
