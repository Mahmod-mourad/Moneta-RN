/* global __DEV__ */
/**
 * The gallery exists only in development. A JavaScript file, so that `require` can be
 * conditional: in a production bundle Metro removes the branch that is never taken, and with it
 * the gallery and everything only it uses. `pnpm bundle:gallery` checks this.
 */
if (__DEV__) {
  module.exports = {
    GalleryRoute: require('./gallery/GalleryScreen').GalleryScreen,
    GalleryLink: require('./gallery/GalleryLink').GalleryLink,
  };
} else {
  module.exports = {
    GalleryRoute: require('./gallery/NoGallery').NoGallery,
    GalleryLink: () => null,
  };
}
