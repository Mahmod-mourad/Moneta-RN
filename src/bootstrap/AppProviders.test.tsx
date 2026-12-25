import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useTheme } from '@/design-system';
import { SettingsScreen } from '@/features/settings';

import { AppProviders } from './AppProviders';
import { createAppDependencies } from './create-app-dependencies';
import { createTestPorts } from './test-ports';

function ThemeProbe() {
  return <Text testID="background">{JSON.stringify(useTheme().colors.background)}</Text>;
}

it('gives a chosen appearance to the platform and keeps the platform colours', async () => {
  const fake = createTestPorts();
  await render(
    <AppProviders dependencies={createAppDependencies(fake.ports)}>
      <ThemeProbe />
      <SettingsScreen />
    </AppProviders>,
  );
  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(fake.log).toContain('appearance dark');
  expect(screen.getByTestId('background')).toHaveTextContent(
    '{"semantic":["systemGroupedBackground"]}',
  );
});
