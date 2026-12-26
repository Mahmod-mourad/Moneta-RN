import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { minTouchTarget } from '../tokens';
import { SwitchRow } from './SwitchRow';

afterEach(() => {
  jest.restoreAllMocks();
});

it('is one switch for a screen reader, with the words beside it as its name', async () => {
  const onChange = jest.fn();
  await render(<SwitchRow label="Lock the app" value={false} onChange={onChange} />);
  await fireEvent(screen.getByRole('switch', { name: 'Lock the app' }), 'valueChange', true);
  expect(onChange).toHaveBeenCalledWith(true);
  expect(screen.getByText('Lock the app')).toHaveProp('accessible', false);
  expect(screen.getByText('Lock the app')).toHaveProp('importantForAccessibility', 'no');
});

it.each([
  ['ios', false],
  ['android', true],
] as const)('has the accent of the app on Android only: %s', async (os, isColoured) => {
  jest.replaceProperty(Platform, 'OS', os);
  await render(<SwitchRow label="Lock the app" value onChange={jest.fn()} />);
  const { thumbTintColor } = screen.getByLabelText('Lock the app').props as Record<string, unknown>;
  expect(thumbTintColor != null).toBe(isColoured);
});

it('is tall enough for a finger', async () => {
  await render(<SwitchRow label="Lock the app" value onChange={jest.fn()} />);
  expect(JSON.stringify(screen.toJSON())).toContain(`"minHeight":${String(minTouchTarget)}`);
});
