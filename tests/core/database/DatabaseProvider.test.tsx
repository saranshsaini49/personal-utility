/**
 * MOCKED: initializeDatabase is replaced, so no SQLite runs here. These tests verify the
 * provider's loading / ready / failed behavior and what users are shown.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { initializeDatabase, type AppDatabase } from '@/core/database/client';
import { DatabaseProvider, useDatabase } from '@/core/database/DatabaseProvider';
import { DatabaseInitializationError } from '@/core/database/errors';

jest.mock('@/core/database/client', () => ({ initializeDatabase: jest.fn() }));

const initialize = jest.mocked(initializeDatabase);
const fakeDatabase = { kind: 'fake-database' } as unknown as AppDatabase;

function Child() {
  const database = useDatabase();
  return <Text>{database === fakeDatabase ? 'child sees database' : 'wrong database'}</Text>;
}

const RAW_DETAIL = 'SQLITE_CORRUPT: malformed disk image at /data/user/0/app/personal-utility.db';

function setDevelopmentMode(isDevelopment: boolean) {
  Object.assign(globalThis, { __DEV__: isDevelopment });
}

describe('DatabaseProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    setDevelopmentMode(true);
    jest.restoreAllMocks();
  });

  it('shows a loading state and renders no children while preparing', async () => {
    initialize.mockReturnValue(new Promise(() => undefined));

    await render(
      <DatabaseProvider>
        <Child />
      </DatabaseProvider>,
    );

    expect(screen.getByLabelText('Preparing your data')).toBeOnTheScreen();
    expect(screen.queryByText('child sees database')).not.toBeOnTheScreen();
  });

  it('renders children with the database once initialization succeeds', async () => {
    initialize.mockResolvedValue(fakeDatabase);

    await render(
      <DatabaseProvider>
        <Child />
      </DatabaseProvider>,
    );

    expect(await screen.findByText('child sees database')).toBeOnTheScreen();
  });

  it.each(['open', 'migrate'] as const)(
    'shows a safe recovery screen when the %s stage fails',
    async (stage) => {
      setDevelopmentMode(false);
      initialize.mockRejectedValue(new DatabaseInitializationError(stage, new Error(RAW_DETAIL)));

      await render(
        <DatabaseProvider>
          <Child />
        </DatabaseProvider>,
      );

      expect(await screen.findByText('Your data could not be opened')).toBeOnTheScreen();
      expect(screen.getByText(/has not deleted your saved data/)).toBeOnTheScreen();
      expect(screen.queryByText(/SQLITE_CORRUPT/)).not.toBeOnTheScreen();
      expect(screen.queryByText(/personal-utility\.db/)).not.toBeOnTheScreen();
      expect(screen.queryByText('child sees database')).not.toBeOnTheScreen();
      expect(console.error).not.toHaveBeenCalled(); // nothing is logged in release builds
    },
  );

  it('shows diagnostics and logs the failure stage only in development', async () => {
    setDevelopmentMode(true);
    initialize.mockRejectedValue(
      new DatabaseInitializationError('verify', new Error('3 violations')),
    );

    await render(<DatabaseProvider>{null}</DatabaseProvider>);

    expect(await screen.findByText('verify: 3 violations')).toBeOnTheScreen();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('verify: 3 violations'));
  });

  it('retries initialization when the user taps "Try again"', async () => {
    setDevelopmentMode(false);
    initialize
      .mockRejectedValueOnce(new DatabaseInitializationError('open', new Error(RAW_DETAIL)))
      .mockResolvedValueOnce(fakeDatabase);

    await render(
      <DatabaseProvider>
        <Child />
      </DatabaseProvider>,
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('child sees database')).toBeOnTheScreen();
    expect(initialize).toHaveBeenCalledTimes(2);
  });

  it('treats an unexpected rejection as a failure instead of crashing', async () => {
    setDevelopmentMode(false);
    initialize.mockRejectedValue(new Error('something else'));

    await render(<DatabaseProvider>{null}</DatabaseProvider>);

    expect(await screen.findByText('Your data could not be opened')).toBeOnTheScreen();
  });
});

describe('useDatabase', () => {
  it('throws outside a DatabaseProvider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(render(<Child />)).rejects.toThrow(
      'useDatabase must be used within a DatabaseProvider.',
    );

    jest.restoreAllMocks();
  });
});
