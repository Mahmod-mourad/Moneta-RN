import type { ReactNode } from 'react';

interface Gallery {
  GalleryRoute: () => ReactNode;
  GalleryLink: () => ReactNode;
}

const load = () => jest.requireActual<Gallery>('./gallery-route');

const dev = globalThis as unknown as { __DEV__: boolean };

afterEach(() => {
  dev.__DEV__ = true;
  jest.resetModules();
});

it('is the gallery, with a way into it, in development', () => {
  const { GalleryRoute, GalleryLink } = load();
  expect([GalleryRoute.name, GalleryLink.name]).toEqual(['GalleryScreen', 'GalleryLink']);
});

it('is a way back to Settings, and shows no link, in production', () => {
  dev.__DEV__ = false;
  const { GalleryRoute, GalleryLink } = load();
  expect(GalleryRoute.name).toBe('NoGallery');
  expect(GalleryLink()).toBeNull();
});
