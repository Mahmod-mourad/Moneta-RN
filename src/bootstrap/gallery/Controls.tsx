import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ChoiceRow, Group, spacing, SwitchRow, TextField } from '@/design-system';

import { useWords } from './words';

const nothing = () => undefined;
const CHOICES = ['first', 'second'] as const;

function Buttons() {
  const words = useWords();
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {words.buttons}
      </AppText>
      <Button title={words.primary} onPress={nothing} />
      <Button title={words.secondary} kind="secondary" onPress={nothing} />
      <Button title={words.destructive} kind="destructive" onPress={nothing} />
      <Button title={words.disabled} disabled onPress={nothing} />
      <Button title={words.loading} loading onPress={nothing} />
    </View>
  );
}

/** Buttons, fields and choices. */
export function Controls() {
  const words = useWords();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<(typeof CHOICES)[number]>('first');
  const [isOn, setIsOn] = useState(true);
  return (
    <View style={styles.section}>
      <Buttons />
      <AppText variant="headline" accessibilityRole="header">
        {words.fields}
      </AppText>
      <TextField label={words.field} value={text} onChangeText={setText} />
      <TextField
        testID="field-with-error"
        label={words.fieldWithError}
        value={text}
        onChangeText={setText}
        error={words.fieldError}
      />
      <Group title={words.choices} footer={words.choiceNote} accessibilityRole="radiogroup">
        {CHOICES.map((choice) => (
          <ChoiceRow
            key={choice}
            label={words[choice]}
            selected={chosen === choice}
            onSelect={() => {
              setChosen(choice);
            }}
          />
        ))}
      </Group>
      <Group title={words.switches}>
        <SwitchRow label={words.setting} value={isOn} onChange={setIsOn} />
        <SwitchRow label={words.disabled} value={false} disabled onChange={nothing} />
      </Group>
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
