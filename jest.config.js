/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@modules/(.*)$': '<rootDir>/modules/$1',
  },
  testMatch: [
    '<rootDir>/{src,modules,packages}/**/*.test.{ts,tsx}',
    '<rootDir>/scripts/**/*.test.js',
  ],
  collectCoverageFrom: ['{src,modules,packages}/**/*.{ts,tsx}', '!**/*.d.ts', '!**/*.test.*'],
};
