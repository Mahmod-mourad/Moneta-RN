import { connectQueriesToPhone } from './connect-queries';

jest.mock('./connect-queries', () => ({ connectQueriesToPhone: jest.fn() }));
jest.mock('./platform-ports', () => ({
  createPlatformPorts: () =>
    jest.requireActual<typeof import('./test-ports')>('./test-ports').createTestPorts().ports,
}));

it('connects the query cache to the phone when the app starts', () => {
  jest.requireActual('./RootLayout');
  expect(connectQueriesToPhone).toHaveBeenCalledTimes(1);
});
