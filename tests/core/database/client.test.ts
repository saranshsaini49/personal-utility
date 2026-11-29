/**
 * MOCKED: expo-sqlite (native), Drizzle's expo driver and migrator are replaced with mocks.
 * These tests verify OUR orchestration (ordering, error stages, single connection, cleanup).
 * They do not verify native expo-sqlite or SQLite behavior. See tests/integration for that.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';

import { closeDatabase, initializeDatabase } from '@/core/database/client';
import { DatabaseInitializationError } from '@/core/database/errors';

import projectMigrations from '../../../drizzle/migrations';

jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn() }));
jest.mock('drizzle-orm/expo-sqlite', () => ({ drizzle: jest.fn(() => ({ kind: 'drizzle-db' })) }));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ migrate: jest.fn() }));

/** Number of migrations in the committed journal. A fully migrated database records this many. */
const JOURNAL_LENGTH = projectMigrations.journal.entries.length;

interface FakeOptions {
  foreignKeys?: number;
  violations?: { table: string }[];
  appliedMigrations?: number;
}

/** A connection whose responses are keyed by the SQL it receives. */
function fakeConnection({
  foreignKeys = 1,
  violations = [],
  appliedMigrations = JOURNAL_LENGTH,
}: FakeOptions = {}) {
  const calls: string[] = [];
  return {
    calls,
    closeSync: jest.fn(),
    execSync: jest.fn((sql: string) => {
      calls.push(sql);
    }),
    getAllSync: jest.fn((sql: string) => {
      calls.push(sql);
      if (sql.startsWith('PRAGMA foreign_keys')) return [{ foreign_keys: foreignKeys }];
      if (sql.startsWith('PRAGMA foreign_key_check')) return violations;
      if (sql.includes('__drizzle_migrations')) return [{ applied: appliedMigrations }];
      return [];
    }),
  };
}

const open = jest.mocked(openDatabaseSync);
const runMigrations = jest.mocked(migrate);

async function failureOf(promise: Promise<unknown>): Promise<DatabaseInitializationError> {
  try {
    await promise;
  } catch (error) {
    return error as DatabaseInitializationError;
  }
  throw new Error('Expected initializeDatabase to reject.');
}

describe('initializeDatabase (mocked expo-sqlite)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    runMigrations.mockResolvedValue(undefined);
  });

  afterEach(() => closeDatabase());

  it('opens, enables foreign keys, migrates, then verifies, in that order', async () => {
    const connection = fakeConnection();
    open.mockReturnValue(connection as never);
    runMigrations.mockImplementation(async () => {
      connection.calls.push('MIGRATE');
    });

    await initializeDatabase();

    expect(connection.calls).toEqual([
      'PRAGMA foreign_keys = ON;',
      'PRAGMA foreign_keys;',
      'MIGRATE',
      'SELECT COUNT(*) AS applied FROM "__drizzle_migrations";',
      'PRAGMA foreign_keys;',
      'PRAGMA foreign_key_check;',
    ]);
    expect(drizzle).toHaveBeenCalledWith(connection);
  });

  it('shares one connection and one migration run across repeated and concurrent calls', async () => {
    open.mockReturnValue(fakeConnection() as never);

    const [first, second] = await Promise.all([initializeDatabase(), initializeDatabase()]);
    const third = await initializeDatabase();

    expect(first).toBe(second);
    expect(first).toBe(third);
    expect(open).toHaveBeenCalledTimes(1);
    expect(runMigrations).toHaveBeenCalledTimes(1);
  });

  it('reports an open failure with the "open" stage', async () => {
    open.mockImplementation(() => {
      throw new Error('unable to open database file');
    });

    const error = await failureOf(initializeDatabase());

    expect(error).toBeInstanceOf(DatabaseInitializationError);
    expect(error.stage).toBe('open');
    expect(error.message).not.toContain('unable to open');
    expect(error.diagnostics).toContain('unable to open database file');
    expect(runMigrations).not.toHaveBeenCalled();
  });

  it('fails in the "configure" stage and closes the connection if foreign keys do not enable', async () => {
    const connection = fakeConnection({ foreignKeys: 0 });
    open.mockReturnValue(connection as never);

    const error = await failureOf(initializeDatabase());

    expect(error.stage).toBe('configure');
    expect(connection.closeSync).toHaveBeenCalledTimes(1);
    expect(runMigrations).not.toHaveBeenCalled();
  });

  it('reports a migration failure with the "migrate" stage and closes the connection', async () => {
    const connection = fakeConnection();
    open.mockReturnValue(connection as never);
    runMigrations.mockRejectedValue(new Error('near "(": syntax error'));

    const error = await failureOf(initializeDatabase());

    expect(error.stage).toBe('migrate');
    expect(error.message).not.toContain('syntax error');
    expect(connection.closeSync).toHaveBeenCalledTimes(1);
  });

  it('treats a skipped migration as a "migrate" failure', async () => {
    open.mockReturnValue(fakeConnection({ appliedMigrations: JOURNAL_LENGTH - 1 }) as never);

    const error = await failureOf(initializeDatabase());

    expect(error.stage).toBe('migrate');
    expect(error.diagnostics).toContain('were not applied');
  });

  it('treats a database from a newer app version as a "migrate" failure', async () => {
    open.mockReturnValue(fakeConnection({ appliedMigrations: JOURNAL_LENGTH + 1 }) as never);

    const error = await failureOf(initializeDatabase());

    expect(error.stage).toBe('migrate');
    expect(error.diagnostics).toContain('newer version');
  });

  it('treats foreign-key violations as a "verify" failure without exposing row data', async () => {
    const connection = fakeConnection({ violations: [{ table: 'children' }] });
    open.mockReturnValue(connection as never);

    const error = await failureOf(initializeDatabase());

    expect(error.stage).toBe('verify');
    expect(error.diagnostics).toContain('children');
    expect(connection.closeSync).toHaveBeenCalledTimes(1);
  });

  it('starts clean on retry after a failure instead of caching it', async () => {
    open.mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    await failureOf(initializeDatabase());

    open.mockReturnValue(fakeConnection() as never);
    await expect(initializeDatabase()).resolves.toBeDefined();

    expect(open).toHaveBeenCalledTimes(2);
  });
});
