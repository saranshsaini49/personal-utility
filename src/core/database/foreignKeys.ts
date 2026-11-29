/**
 * The minimal synchronous SQLite surface needed for connection-level checks.
 * `expo-sqlite`'s `SQLiteDatabase` satisfies it. Integration tests satisfy it
 * with a `better-sqlite3` adapter so these functions run against real SQLite.
 */
export interface SqliteConnection {
  execSync(source: string): void;
  getAllSync<T>(source: string): T[];
}

interface ForeignKeyViolationRow {
  table: string;
}

/**
 * Turns on foreign-key enforcement for this connection and verifies it took effect.
 *
 * SQLite ignores `PRAGMA foreign_keys` while a transaction is open, silently. This must
 * therefore run immediately after the connection is opened, before any transaction.
 */
export function enableForeignKeys(connection: SqliteConnection): void {
  connection.execSync('PRAGMA foreign_keys = ON;');
  assertForeignKeysEnabled(connection);
}

/** Throws if foreign-key enforcement is not active on this connection. */
export function assertForeignKeysEnabled(connection: SqliteConnection): void {
  const [row] = connection.getAllSync<{ foreign_keys: number }>('PRAGMA foreign_keys;');
  if (row?.foreign_keys !== 1) {
    throw new Error('Foreign-key enforcement is not enabled on this connection.');
  }
}

/**
 * Throws if any existing row violates a foreign-key constraint.
 * The error names affected tables and counts only, never row values.
 */
export function assertForeignKeyIntegrity(connection: SqliteConnection): void {
  const violations = connection.getAllSync<ForeignKeyViolationRow>('PRAGMA foreign_key_check;');
  if (violations.length === 0) {
    return;
  }

  const tables = [...new Set(violations.map((violation) => violation.table))].join(', ');
  throw new Error(`foreign_key_check found ${violations.length} violation(s) in: ${tables}.`);
}
