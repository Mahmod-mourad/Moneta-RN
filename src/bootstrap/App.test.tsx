import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { TextInput } from 'react-native';

import { App } from './App';
import { createAppDependencies } from './create-app-dependencies';
import { createTestPorts } from './test-ports';

const Home = () => <TextInput testID="draft" />;

async function start(options?: Parameters<typeof createTestPorts>[0]) {
  const dependencies = createAppDependencies(createTestPorts(options).ports);
  await renderRouter({
    _layout: () => <App dependencies={dependencies} />,
    '(home)/index': Home,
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
  await fireEvent(screen.getByTestId('draft'), 'layout');
  const draft = screen.getByTestId('draft');

  await act(() => {
    settings.changeLanguage('ar');
  });

  expect(tree()).toContain('"layoutDirection":"rtl"');
  expect(tree()).not.toContain('"layoutDirection":"ltr"');
  expect(tree()).toContain('"direction":"rtl"');
  expect(tree()).toContain('الرئيسية');
  expect(screen.getByTestId('draft')).toBe(draft);
});
