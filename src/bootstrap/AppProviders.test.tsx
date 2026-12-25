import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import { useTheme } from '@/design-system';
import { SettingsScreen } from '@/features/settings';
import { createI18n } from '@/i18n/create-i18n';

import { AppProviders } from './AppProviders';
import { createAppDependencies } from './create-app-dependencies';

function ThemeProbe() {
  return <Text testID="background">{JSON.stringify(useTheme().colors.background)}</Text>;
}

async function start() {
  const applyAppearance = jest.fn();
  const storage = { get: () => null, set: () => undefined };
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <AppProviders dependencies={createAppDependencies({ storage, applyAppearance })}>
        <ThemeProbe />
        <SettingsScreen />
      </AppProviders>
    </I18nextProvider>,
  );
  return applyAppearance;
}

it('gives a chosen appearance to the platform and keeps the platform colours', async () => {
  const applyAppearance = await start();
  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(applyAppearance).toHaveBeenLastCalledWith('dark');
  expect(screen.getByTestId('background')).toHaveTextContent(
    '{"semantic":["systemGroupedBackground"]}',
  );
});
