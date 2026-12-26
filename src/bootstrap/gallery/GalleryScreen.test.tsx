import { fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { I18nextProvider } from 'react-i18next';

import type { Language } from '@/core/language';
import { createI18n } from '@/i18n/create-i18n';

import { GalleryScreen } from './GalleryScreen';

async function show(language: Language) {
  const i18n = createI18n(language);
  const Layout = () => (
    <I18nextProvider i18n={i18n}>
      <Stack />
    </I18nextProvider>
  );
  await renderRouter({ _layout: Layout, index: GalleryScreen });
}

it('shows every component of the design system', async () => {
  await show('en');
  expect(screen.getByRole('button', { name: 'Primary' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Secondary' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Destructive' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Disabled', disabled: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Loading', busy: true })).toBeOnTheScreen();
  expect(screen.getByLabelText('A field with an error')).toBeOnTheScreen();
  expect(screen.getByText('This value is not valid.')).toBeOnTheScreen();
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  expect(screen.getAllByRole('switch')).toHaveLength(2);
  expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Nothing here' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Something went wrong' })).toBeOnTheScreen();
});

it('lets the choices and the field be tried', async () => {
  await show('en');
  await fireEvent.press(screen.getByRole('radio', { name: 'Second' }));
  expect(screen.getByRole('radio', { name: 'Second', checked: true })).toBeOnTheScreen();
  await fireEvent(screen.getByRole('switch', { name: 'A setting' }), 'valueChange', false);
  expect(screen.getByRole('switch', { name: 'A setting', checked: false })).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('A field'), 'typed');
  expect(screen.getByLabelText('A field').props['value']).toBe('typed');
});

it('shows the Arabic plural forms', async () => {
  await show('ar');
  for (const text of ['لا توجد عناصر', 'عنصر واحد', 'عنصران', '3 عناصر', '11 عنصرًا', '100 عنصر']) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
});
