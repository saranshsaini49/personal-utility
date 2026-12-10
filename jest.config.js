const moduleNameMapper = { '^@/(.*)$': '<rootDir>/src/$1' };

/**
 * Two projects so native-module mocking never leaks into real-SQLite tests:
 * - unit: jest-expo preset. expo-sqlite is native and unavailable here, so tests that touch
 *   it use mocks. These prove our logic, not native Expo SQLite behavior.
 * - sqlite-integration: plain Node with better-sqlite3 (dev-only). Runs real SQLite and
 *   Drizzle's real expo migrator against Drizzle Kit generated SQL.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  projects: [
    {
      displayName: 'unit',
      preset: 'jest-expo',
      rootDir: __dirname,
      roots: ['<rootDir>/tests'],
      testPathIgnorePatterns: ['/node_modules/', '<rootDir>/tests/integration/'],
      moduleNameMapper: {
        ...moduleNameMapper,
        // Native module; tests drive its Android dialog through this mock.
        '^@react-native-community/datetimepicker$': '<rootDir>/tests/mocks/datetimepicker.ts',
      },
    },
    {
      displayName: 'sqlite-integration',
      rootDir: __dirname,
      roots: ['<rootDir>/tests/integration'],
      testEnvironment: 'node',
      moduleNameMapper,
      testTimeout: 60000,
    },
  ],
};
