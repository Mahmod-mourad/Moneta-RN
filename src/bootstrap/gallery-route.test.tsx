const load = () => jest.requireActual<{ GalleryRoute: { name: string } }>('./gallery-route');

const dev = globalThis as unknown as { __DEV__: boolean };

afterEach(() => {
  dev.__DEV__ = true;
  jest.resetModules();
});

it('is the gallery in development', () => {
  expect(load().GalleryRoute.name).toBe('GalleryScreen');
});

it('is a way back to Settings in production', () => {
  dev.__DEV__ = false;
  expect(load().GalleryRoute.name).toBe('NoGallery');
});
