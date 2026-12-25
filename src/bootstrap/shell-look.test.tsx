/** What a person sees of the shell at once: headers, tab names and bars, as they reach the platform. */
import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Platform, Text } from 'react-native';

import { colors } from '@/design-system';
import { scheme } from '@/design-system/test-scheme';
import * as tokens from '@/design-system/tokens';

import { App } from './App';
import { createAppDependencies } from './create-app-dependencies';
import { HomeStack, SettingsStack, TransactionsStack, TransferStack } from './tab-stacks';
import { createTestPorts } from './test-ports';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual<typeof import('@/design-system/test-scheme')>('@/design-system/test-scheme')
      .scheme.current,
}));
jest.mock('expo-status-bar', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { StatusBar: (props: object) => createElement(View, { testID: 'status-bar', ...props }) };
});

interface Node {
  type: string;
  props: Record<string, unknown>;
  children: (Node | string)[] | null;
}

const isNode = (item: unknown): item is Node =>
  typeof item === 'object' && item !== null && 'props' in item;

/** The props of the first native view of a type, which no query of the library can reach. */
function propsOf(type: string): Record<string, unknown> {
  const queue: unknown[] = [screen.toJSON()].flat();
  for (const item of queue) {
    if (!isNode(item)) continue;
    if (item.type === type) return item.props;
    queue.push(...(item.children ?? []));
  }
  throw new Error(`no ${type} on screen`);
}

const Page = () => <Text>page</Text>;

async function start(saved: Record<string, string> = {}) {
  const dependencies = createAppDependencies(createTestPorts({ saved }).ports);
  await renderRouter({
    _layout: () => <App dependencies={dependencies} />,
    '(home)/_layout': HomeStack,
    '(home)/index': Page,
    'transactions/_layout': TransactionsStack,
    'transactions/index': Page,
    'transfer/_layout': TransferStack,
    'transfer/index': Page,
    'settings/_layout': SettingsStack,
    'settings/index': Page,
  });
}

beforeEach(() => {
  scheme.current = 'light';
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('gives the header its direction and iOS its large title', async () => {
  await start({ 'settings.language': 'ar' });
  expect(propsOf('RNSScreenStackHeaderConfig')).toMatchObject({
    direction: 'rtl',
    largeTitle: true,
  });
});

it('gives the header the dark colours in a dark app, and leaves the status bar to the scheme', async () => {
  scheme.current = 'dark';
  await start();
  expect(propsOf('RNSScreenStackHeaderConfig')).toMatchObject({
    color: colors.dark.accent,
    userInterfaceStyle: 'dark',
  });
  expect(screen.getByTestId('status-bar')).toHaveProp('style', 'auto');
});

it('draws the header of Android in the colour of the screen, and names every tab', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await start();
  expect(propsOf('RNSScreenStackHeaderConfig')).toMatchObject({
    backgroundColor: colors.light.background,
    hideShadow: true,
  });
  expect(JSON.stringify(screen.toJSON())).toContain('"labelVisibilityMode":"labeled"');
});

it('shows the colour of the screen behind a screen that slides away', async () => {
  const page = { backgroundColor: '#123456' };
  jest.spyOn(tokens, 'themeColors').mockReturnValue({
    ...tokens.themeColors('ios', 'light'),
    background: page.backgroundColor,
  });
  await start();
  expect(JSON.stringify(screen.toJSON())).toContain(JSON.stringify(page));
});
