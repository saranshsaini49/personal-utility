import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import migrations from '../../../drizzle/migrations';

import { DATABASE_NAME } from './config';
import { toInitializationError, type DatabaseInitializationStage } from './errors';
import {
  assertForeignKeyIntegrity,
  assertForeignKeysEnabled,
  enableForeignKeys,
} from './foreignKeys';
import { assertAllMigrationsApplied, assertValidMigrationJournal } from './migrationSafety';

export type AppDatabase = ExpoSQLiteDatabase;

interface DatabaseState {
  connection?: SQLiteDatabase;
  initialization?: Promise<AppDatabase>;
}

declare global {
  // Held on globalThis so that Fast Refresh re-evaluating this module reuses the
  // existing connection instead of opening a second one.
  var __personalUtilityDatabase: DatabaseState | undefined;
}

/**
 * Opens, configures, migrates and verifies the app database exactly once.
 *
 * Concurrent and repeated calls (React Strict Mode, Fast Refresh) share a single
 * connection and a single migration run. If initialization fails the connection is
 * closed and the failure is forgotten, so a later call starts clean.
 *
 * Rejects only with `DatabaseInitializationError`.
 */
export function initializeDatabase(): Promise<AppDatabase> {
  const state = (globalThis.__personalUtilityDatabase ??= {});
  state.initialization ??= initialize(state).catch((error: unknown) => {
    discardConnection(state);
    throw toInitializationError('unknown', error);
  });
  return state.initialization;
}

async function initialize(state: DatabaseState): Promise<AppDatabase> {
  const connection = attempt('open', () => openDatabaseSync(DATABASE_NAME));
  state.connection = connection;

  // Must precede every transaction: SQLite silently ignores the PRAGMA inside one.
  attempt('configure', () => enableForeignKeys(connection));

  const database = drizzle(connection);
  try {
    assertValidMigrationJournal(migrations);
    // Drizzle's expo migrator runs all pending migrations in one transaction.
    await migrate(database, migrations);
    assertAllMigrationsApplied(connection, migrations);
  } catch (error) {
    throw toInitializationError('migrate', error);
  }

  attempt('verify', () => {
    assertForeignKeysEnabled(connection);
    assertForeignKeyIntegrity(connection);
  });

  return database;
}

function attempt<T>(stage: DatabaseInitializationStage, action: () => T): T {
  try {
    return action();
  } catch (error) {
    throw toInitializationError(stage, error);
  }
}

function discardConnection(state: DatabaseState): void {
  try {
    state.connection?.closeSync();
  } catch {
    // The connection is being abandoned; a failure to close it adds nothing actionable.
  }
  state.connection = undefined;
  state.initialization = undefined;
}

/**
 * Closes the connection and forgets it. For tests, and for a future import/restore
 * flow that must replace the database file.
 */
export function closeDatabase(): void {
  const state = globalThis.__personalUtilityDatabase;
  if (state) {
    discardConnection(state);
  }
}
