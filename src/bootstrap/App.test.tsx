import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { useState } from 'react';
import { TextInput } from 'react-native';

import { App } from './App';
import { createAppDependencies } from './create-app-dependencies';
import { createTestPorts } from './test-ports';

function Home() {
  const [draft, setDraft] = useState('');
  return <TextInput testID="draft" value={draft} onChangeText={setDraft} />;
}
const Empty = () => null;

async function start(options?: Parameters<typeof createTestPorts>[0]) {
  const dependencies = createAppDependencies(createTestPorts(options).ports);
  await renderRouter({
    _layout: () => <App dependencies={dependencies} />,
    '(home)/index': Home,
    'transactions/index': Empty,
    'transfer/index': Empty,
    'settings/index': Empty,
  });
  return dependencies.settings;
}

const tree = () => JSON.stringify(screen.toJSON());

it('starts in the saved language, with the tab bar in its direction', async () => {
  await start({ saved: { 'settings.language': 'ar' } });
  expect(tree()).toContain('"layoutDirection":"rtl"');
  expect(tree()).toContain('الرئيسية');
});

it('turns to Arabic in place: the words, the views and the tab bar, and nothing typed is lost', async () => {
  const settings = await start();
  expect(tree()).toContain('"layoutDirection":"ltr"');
  await fireEvent.changeText(screen.getByTestId('draft'), 'half a sen');

  await act(() => {
    settings.changeLanguage('ar');
  });

  expect(tree()).toContain('"layoutDirection":"rtl"');
  expect(tree()).not.toContain('"layoutDirection":"ltr"');
  expect(tree()).toContain('"direction":"rtl"');
  expect(tree()).toContain('الرئيسية');
  expect(screen.getByTestId('draft')).toHaveProp('value', 'half a sen');
});
