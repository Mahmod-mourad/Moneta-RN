/** The mark on the transfer tab. */
import { act } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

let mockListener: () => void = () => undefined;
const mockTransfer = { status: 'outcomeUnknown' };

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () =>
    jest.requireActual<typeof import('./test-ports')>('./test-ports').createTestPorts().ports,
}));
const mockHasOpenTransfer = jest.fn(() => mockTransfer.status === 'outcomeUnknown');
jest.mock('@/features/transfers', () => {
  const { useSyncExternalStore } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual<object>('@/features/transfers'),
    useHasOpenTransfer: () =>
      useSyncExternalStore(
        (listener) => {
          mockListener = listener;
          return () => undefined;
        },
        () => mockHasOpenTransfer(),
      ),
  };
});

/** What the native views of the tab bar are told to show as a mark, one entry for each tab. */
function marksIn(node: unknown): unknown[] {
  if (Array.isArray(node)) return node.flatMap(marksIn);
  if (node === null || typeof node !== 'object') return [];
  const { props, children } = node as { props?: { badgeValue?: unknown }; children?: unknown };
  return [props?.badgeValue, ...marksIn(children)].filter((mark) => mark !== undefined);
}
const marks = () => marksIn(screen.toJSON());

it('marks the transfer tab for as long as a transfer has no answer', async () => {
  await renderRouter('src/app', { initialUrl: '/' });
  await screen.findByTestId('account-a1');
  expect(marks()).toEqual(['1']);
  await act(() => {
    mockTransfer.status = 'completed';
    mockListener();
  });
  expect(marks()).toEqual([]);
}, 120_000);
