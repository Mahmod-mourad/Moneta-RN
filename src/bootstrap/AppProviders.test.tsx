import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { AppText, useTheme } from '@/design-system';
import { SettingsScreen } from '@/features/settings';
import { createI18n } from '@/i18n/create-i18n';

import { AppProviders } from './AppProviders';
import { createAppDependencies } from './create-app-dependencies';

function SchemeProbe() {
  return <AppText>{`scheme: ${useTheme().scheme}`}</AppText>;
}

function createStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

async function start(storage = createStorage()) {
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <AppProviders dependencies={createAppDependencies({ storage })}>
        <SchemeProbe />
        <SettingsScreen />
      </AppProviders>
    </I18nextProvider>,
  );
}

it('starts with the saved appearance', async () => {
  await start(createStorage({ 'settings.appearance': 'dark' }));
  expect(screen.getByText('scheme: dark')).toBeOnTheScreen();
});

it('changes the theme of the whole app from the settings screen', async () => {
  await start();
  expect(screen.getByText('scheme: light')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(screen.getByText('scheme: dark')).toBeOnTheScreen();
});
