const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Files that are written while the app is running: the pictures of the flows, and the list of phones
// that Expo keeps. Metro would call that a change of the app, and on iOS its "Refreshing…" window
// then lies over the whole screen and takes the next tap. Expo leaves out .expo/types for this too.
const NOT_THE_APP = /[\\/]\.expo[\\/](e2e[\\/]|devices\.json$)/;
config.resolver.blockList = [config.resolver.blockList, NOT_THE_APP].flat();

module.exports = config;
