const { transformIgnorePatterns } = require('jest-expo/jest-preset');

// The same on every machine, and not UTC: there a mistake with the zone of the phone cannot show.
process.env.TZ = 'Africa/Cairo';

// Needs a bank that runs. `pnpm test:live` gives the address and asks for this file by name.
const live = process.env.LIVE_BANK_URL ? [] : ['live-bank.test.ts$'];

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // The first test of a file loads the whole app, which takes long on a busy machine.
  testTimeout: 20000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  // FlashList is published as modern modules, which Jest does not read.
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', '(.pnpm|@shopify/flash-list|'),
  ),
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@modules/(.*)$': '<rootDir>/modules/$1',
  },
  // Everywhere, so that a test in a new folder cannot be forgotten here.
  testMatch: ['<rootDir>/**/*.test.{ts,tsx,js}'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/(ios|android)/', ...live],
  collectCoverageFrom: ['{src,modules,packages}/**/*.{ts,tsx}', '!**/*.d.ts', '!**/*.test.*'],
};
