/**
 * REAL SQLite (better-sqlite3), real Drizzle Kit generated SQL. Not mocked.
 * It verifies SQLite semantics and our helpers' logic, not native expo-sqlite itself.
 */
import path from 'node:path';

import {
  assertForeignKeyIntegrity,
  assertForeignKeysEnabled,
  enableForeignKeys,
} from '@/core/database/foreignKeys';

import {
  generateMigrations,
  openTestDatabase,
  type GeneratedMigrations,
  type TestDatabase,
} from './helpers/sqlite';

const SCHEMA = path.resolve(__dirname, '../fixtures/parentChild.schema.ts');

describe('foreign-key policy (real SQLite)', () => {
  let migrations: GeneratedMigrations;
  let database: TestDatabase;

  beforeAll(() => {
    migrations = generateMigrations(SCHEMA);
  });

  beforeEach(async () => {
    database = openTestDatabase();
    await database.migrate(migrations);
  });

  afterEach(() => database.close());

  const insertParent = () =>
    database.sqlite.prepare("INSERT INTO parents (name) VALUES ('p')").run();
  const insertChild = (parentId: number) =>
    database.sqlite.prepare('INSERT INTO children (parent_id) VALUES (?)').run(parentId);
  const countChildren = () =>
    (database.sqlite.prepare('SELECT COUNT(*) AS n FROM children').get() as { n: number }).n;

  it('does not enforce foreign keys on a default connection', () => {
    expect(() => assertForeignKeysEnabled(database.connection)).toThrow(/not enabled/);
    expect(() => insertChild(999)).not.toThrow();
  });

  it('enforces foreign keys after enableForeignKeys', () => {
    enableForeignKeys(database.connection);

    expect(() => assertForeignKeysEnabled(database.connection)).not.toThrow();
    expect(() => insertChild(999)).toThrow(/FOREIGN KEY constraint failed/);
  });

  it('fails loudly if enabling is attempted inside a transaction', () => {
    // SQLite silently ignores the PRAGMA inside a transaction. Verification must catch it.
    database.sqlite.exec('BEGIN');

    expect(() => enableForeignKeys(database.connection)).toThrow(/not enabled/);

    database.sqlite.exec('ROLLBACK');
  });

  it('accepts a database with no violations', () => {
    enableForeignKeys(database.connection);
    const parent = insertParent();
    insertChild(Number(parent.lastInsertRowid));

    expect(() => assertForeignKeyIntegrity(database.connection)).not.toThrow();
  });

  it('detects existing violations and reports tables and counts only', () => {
    insertChild(987654); // allowed because enforcement is off

    const failure = (() => {
      try {
        assertForeignKeyIntegrity(database.connection);
      } catch (error) {
        return error as Error;
      }
      return undefined;
    })();

    expect(failure?.message).toMatch(/1 violation\(s\) in: children/);
    expect(failure?.message).not.toContain('987654');
  });

  describe('why table rebuilds need a connection-level procedure', () => {
    it('PRAGMA foreign_keys = OFF is ignored inside a transaction, so DROP TABLE cascades', () => {
      enableForeignKeys(database.connection);
      const parent = insertParent();
      insertChild(Number(parent.lastInsertRowid));
      expect(countChildren()).toBe(1);

      // This is what the Drizzle migrator does: everything runs inside BEGIN ... COMMIT.
      database.sqlite.exec('BEGIN');
      database.sqlite.exec('PRAGMA foreign_keys = OFF');
      database.sqlite.exec('DROP TABLE parents');
      database.sqlite.exec('COMMIT');

      expect(countChildren()).toBe(0); // children were silently deleted by ON DELETE CASCADE
    });

    it('does not cascade when foreign keys are disabled outside the transaction', () => {
      enableForeignKeys(database.connection);
      const parent = insertParent();
      insertChild(Number(parent.lastInsertRowid));

      database.sqlite.exec('PRAGMA foreign_keys = OFF');
      database.sqlite.exec('BEGIN');
      database.sqlite.exec('DROP TABLE parents');
      database.sqlite.exec('COMMIT');

      expect(countChildren()).toBe(1); // the orphan is preserved, and now detectable
      expect(() => assertForeignKeyIntegrity(database.connection)).toThrow(/violation/);
    });
  });
});
