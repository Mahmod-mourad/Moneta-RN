import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppText, useTheme } from '@/design-system';
import { SettingsScreen, type SettingsTexts } from '@/features/settings';

import { AppProviders } from './AppProviders';
import { createAppDependencies } from './create-app-dependencies';

const texts: SettingsTexts = {
  languageTitle: 'Language',
  languages: { system: 'Phone language', en: 'English', ar: 'العربية' },
  appearanceTitle: 'Appearance',
  appearances: { system: 'Phone setting', light: 'Light', dark: 'Dark' },
  saveFailed: 'Not saved',
};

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
    <AppProviders dependencies={createAppDependencies({ storage })}>
      <SchemeProbe />
      <SettingsScreen texts={texts} />
    </AppProviders>,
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
