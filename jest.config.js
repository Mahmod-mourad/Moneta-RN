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
  testMatch: [
    '<rootDir>/{src,modules,packages}/**/*.test.{ts,tsx}',
    '<rootDir>/scripts/**/*.test.js',
  ],
  // The first render of the whole app takes seconds on a busy machine.
  testTimeout: 15_000,
  collectCoverageFrom: ['{src,modules,packages}/**/*.{ts,tsx}', '!**/*.d.ts', '!**/*.test.*'],
};
