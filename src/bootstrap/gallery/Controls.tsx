import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceRow, Group, spacing, TextField } from '@/design-system';

const nothing = () => undefined;
const CHOICES = ['gallery.first', 'gallery.second'] as const;

function Buttons() {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.buttons')}
      </AppText>
      <Button title={t('gallery.primary')} onPress={nothing} />
      <Button title={t('gallery.secondary')} kind="secondary" onPress={nothing} />
      <Button title={t('gallery.destructive')} kind="destructive" onPress={nothing} />
      <Button title={t('gallery.disabled')} disabled onPress={nothing} />
      <Button title={t('gallery.loading')} loading onPress={nothing} />
    </View>
  );
}

/** Buttons, fields and choices. */
export function Controls() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<(typeof CHOICES)[number]>('gallery.first');
  return (
    <View style={styles.section}>
      <Buttons />
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.fields')}
      </AppText>
      <TextField label={t('gallery.field')} value={text} onChangeText={setText} />
      <TextField
        label={t('gallery.fieldWithError')}
        value={text}
        onChangeText={setText}
        error={t('gallery.fieldError')}
      />
      <Group
        title={t('gallery.choices')}
        footer={t('gallery.choiceNote')}
        accessibilityRole="radiogroup"
      >
        {CHOICES.map((choice) => (
          <ChoiceRow
            key={choice}
            label={t(choice)}
            selected={chosen === choice}
            onSelect={() => {
              setChosen(choice);
            }}
          />
        ))}
      </Group>
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
