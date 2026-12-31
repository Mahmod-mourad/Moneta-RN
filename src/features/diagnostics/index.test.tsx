import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { Share } from 'react-native';

import { AppText } from '@/design-system';
import { createI18n } from '@/i18n/create-i18n';

import {
  CatchErrors,
  createErrorReports,
  DiagnosticsProvider,
  ReportsLink,
  ReportsScreen,
} from './index';

function createStorage(text: string | null = null) {
  const saved = { text };
  const storage = {
    get: () => saved.text,
    set: (_key: string, value: string) => {
      saved.text = value;
    },
  };
  return { saved, storage };
}

const start = (storage = createStorage().storage) =>
  createErrorReports({
    storage,
    about: { app: '0.1.0', system: 'ios 27.2' },
    now: () => new Date('2026-12-31T12:00:00Z'),
    lastRequestId: () => 'id-1',
  });

const show = (
  errors: ReturnType<typeof start>,
  what: React.ReactNode,
  language: 'en' | 'ar' = 'en',
) =>
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <DiagnosticsProvider errors={errors}>{what}</DiagnosticsProvider>
    </I18nextProvider>,
  );

describe('the reports', () => {
  it('are there after a new start, the newest first', () => {
    const { storage } = createStorage();
    const before = start(storage);
    before.record('background', new TypeError('one'));
    before.record('crash', new RangeError('two'));
    expect(start(storage).getState()).toMatchObject([
      { kind: 'crash', name: 'RangeError', requestId: 'id-1', app: '0.1.0' },
      { kind: 'background', name: 'TypeError' },
    ]);
  });

  it('never have the message in them', () => {
    const { saved, storage } = createStorage();
    start(storage).record('crash', new Error('Sam Weber got 1250.50'));
    expect(saved.text).toContain('"kind":"crash"');
    expect(saved.text).not.toMatch(/Weber|1250/);
  });

  it('are twenty at most', () => {
    const errors = start();
    for (let count = 0; count < 30; count += 1) errors.record('crash', new Error(String(count)));
    expect(errors.getState()).toHaveLength(20);
  });

  it('have an error once that arrives from two sides', () => {
    const errors = start();
    const error = new Error('x');
    errors.record('screen', error);
    errors.record('crash', error);
    expect(errors.getState()).toHaveLength(1);
  });

  it.each(['{', '[{"at":"yesterday"}]', '7'])('begin again when what was saved is %s', (text) => {
    const errors = start(createStorage(text).storage);
    expect(errors.getState()).toEqual([]);
    errors.record('crash', new Error('x'));
    expect(errors.getState()).toHaveLength(1);
  });

  it('make nothing worse when the phone cannot keep them', () => {
    const errors = start({
      get: () => {
        throw new Error('locked');
      },
      set: () => {
        throw new Error('full');
      },
    });
    expect(() => {
      errors.record('crash', new Error('x'));
    }).not.toThrow();
  });
});

describe('a screen that breaks', () => {
  it('says so, is written down, and can be opened again', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const errors = start();
    const state = { isBroken: true };
    function Screen() {
      if (state.isBroken) throw new TypeError('no account');
      return <AppText>{'Fine'}</AppText>;
    }
    await show(
      errors,
      <CatchErrors>
        <Screen />
      </CatchErrors>,
    );
    expect(screen.getByText('This screen stopped working')).toBeOnTheScreen();
    expect(errors.getState()).toMatchObject([{ kind: 'screen', name: 'TypeError' }]);
    state.isBroken = false;
    await fireEvent.press(screen.getByText('Open it again'));
    expect(screen.getByText('Fine')).toBeOnTheScreen();
    quiet.mockRestore();
  });
});

describe('the screen with the reports', () => {
  it('says that there are none', async () => {
    await show(start(), <ReportsScreen />);
    expect(screen.getByText('No error reports')).toBeOnTheScreen();
  });

  it('shows, shares and deletes them', async () => {
    const share = jest.spyOn(Share, 'share').mockRejectedValue(new Error('closed'));
    const errors = start();
    errors.record('crash', new TypeError('x'));
    await show(errors, <ReportsScreen />);
    expect(screen.getByTestId('report')).toHaveTextContent(/The app closed.*TypeError.*2026/);
    await fireEvent.press(screen.getByTestId('share-reports'));
    expect(share.mock.calls[0]?.[0]).toMatchObject({
      message: expect.stringContaining('last request: id-1') as string,
    });
    await fireEvent.press(screen.getByTestId('delete-reports'));
    expect(screen.getByText('No error reports')).toBeOnTheScreen();
  });

  it('is in Arabic too', async () => {
    const errors = start();
    errors.record('screen', new Error('x'));
    await show(errors, <ReportsScreen />, 'ar');
    expect(screen.getByText('تعطّلت إحدى الشاشات')).toBeOnTheScreen();
  });
});

it('tells in Settings how many there are', async () => {
  const errors = start();
  errors.record('crash', new Error('x'));
  const onOpen = jest.fn();
  await show(errors, <ReportsLink onOpen={onOpen} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Error reports, 1' }));
  expect(onOpen).toHaveBeenCalledTimes(1);
});
