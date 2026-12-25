/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // The first test of a file loads the whole app, which takes long on a busy machine.
  testTimeout: 20000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@modules/(.*)$': '<rootDir>/modules/$1',
  },
  // Everywhere, so that a test in a new folder cannot be forgotten here.
  testMatch: ['<rootDir>/**/*.test.{ts,tsx,js}'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/(ios|android)/'],
  collectCoverageFrom: ['{src,modules,packages}/**/*.{ts,tsx}', '!**/*.d.ts', '!**/*.test.*'],
};
