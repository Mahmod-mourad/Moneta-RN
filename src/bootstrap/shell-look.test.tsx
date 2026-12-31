/** What a person sees of the shell at once: headers, tab names and bars, as they reach the platform. */
import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Platform, Text } from 'react-native';

import { colors } from '@/design-system';
import { scheme } from '@/design-system/test-scheme';
import * as tokens from '@/design-system/tokens';
import ar from '@/locales/ar.json';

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

/** The props of every native view of a type, which no query of the library can reach. */
function allOf(type: string): Record<string, unknown>[] {
  const queue: unknown[] = [screen.toJSON()].flat();
  const found: Record<string, unknown>[] = [];
  for (const item of queue) {
    if (!isNode(item)) continue;
    if (item.type === type) found.push(item.props);
    queue.push(...(item.children ?? []));
  }
  return found;
}

function propsOf(type: string): Record<string, unknown> {
  const [first] = allOf(type);
  if (first === undefined) throw new Error(`no ${type} on screen`);
  return first;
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

it('gives each tab its name, and the header of the tab the same one', async () => {
  await start();
  const names = ['Home', 'Transactions', 'Transfer', 'Settings'];
  expect(allOf('RNSTabsScreenIOS').map((tab) => tab['title'])).toEqual(names);
  expect(allOf('RNSScreenStackHeaderConfig').map((header) => header['title'])).toEqual(names);
});

it('names the way back in the language of now, and does not leave it to iOS', async () => {
  await start({ 'settings.language': 'ar' });
  const headers = allOf('RNSScreenStackHeaderConfig');
  const names = [ar.tabs.home, ar.tabs.transactions, ar.tabs.transfer, ar.tabs.settings];
  expect(headers.map((header) => header['backTitle'])).toEqual(names);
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
  expect(propsOf('RNSTabsHostIOS')).toHaveProperty('tabBarTintColor', colors.dark.accent);
  expect(screen.getByTestId('status-bar')).toHaveProp('style', 'auto');
});

it('writes the title of a dark Android header in the light text colour', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  scheme.current = 'dark';
  await start();
  expect(propsOf('RNSScreenStackHeaderConfig')).toHaveProperty(
    'titleColor',
    colors.dark.textPrimary,
  );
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
