import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import type { AppDatabase } from '@/core/database';
import { enableForeignKeys, type SqliteConnection } from '@/core/database/foreignKeys';
import { migrationKey } from '@/core/database/migrationSafety';

/** The exact shape Drizzle's expo migrator (and drizzle-kit's migrations.js) uses. */
export type GeneratedMigrations = Parameters<typeof migrate>[1];
type MigrationEntry = GeneratedMigrations['journal']['entries'][number];

const DRIZZLE_KIT_BIN = path.resolve(__dirname, '../../../node_modules/drizzle-kit/bin.cjs');
const PROJECT_MIGRATIONS_DIR = path.resolve(__dirname, '../../../drizzle');

export interface TestDatabase {
  sqlite: Database.Database;
  connection: SqliteConnection;
  /**
   * Drizzle over better-sqlite3, typed as the app's `AppDatabase` so repositories can be
   * tested unchanged. Both drivers use Drizzle's synchronous SQLite session and the same
   * query builder; only the native binding differs.
   */
  db: AppDatabase;
  /** Runs the real `drizzle-orm/expo-sqlite/migrator` against this database. */
  migrate(migrations: GeneratedMigrations): Promise<void>;
  close(): void;
}

/**
 * Opens an in-memory SQLite database that behaves like a default SQLite connection:
 * foreign keys are OFF. (better-sqlite3 compiles SQLite with them ON by default, which
 * would hide exactly the problem `enableForeignKeys` exists to solve.)
 */
export function openTestDatabase(): TestDatabase {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = OFF');

  const connection: SqliteConnection = {
    execSync: (source) => {
      sqlite.exec(source);
    },
    getAllSync: <T>(source: string) => sqlite.prepare(source).all() as T[],
  };

  const database = drizzle(sqlite);

  return {
    sqlite,
    connection,
    db: database as unknown as AppDatabase,
    // better-sqlite3 and expo-sqlite both give Drizzle a synchronous SQLite session, and the
    // expo migrator only calls `db.dialect.migrate(...)`, so it runs unchanged on this database.
    migrate: (migrations) =>
      migrate(database as unknown as Parameters<typeof migrate>[0], migrations),
    close: () => sqlite.close(),
  };
}

/** Runs the project's installed drizzle-kit on a schema file and loads the result. */
export function generateMigrations(schemaFile: string): GeneratedMigrations {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-utility-migrations-'));
  try {
    execFileSync(
      process.execPath,
      [
        DRIZZLE_KIT_BIN,
        'generate',
        '--dialect',
        'sqlite',
        '--driver',
        'expo',
        '--schema',
        schemaFile,
        '--out',
        outDir,
      ],
      { stdio: 'pipe' },
    );
    return loadGeneratedMigrations(outDir);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

/** The committed migrations in `drizzle/`, exactly as the app ships them. */
export function loadProjectMigrations(): GeneratedMigrations {
  return loadGeneratedMigrations(PROJECT_MIGRATIONS_DIR);
}

/**
 * A database prepared the way the app prepares it: foreign keys enabled, then every
 * committed migration applied by the real Drizzle expo migrator.
 */
export async function openMigratedProjectDatabase(): Promise<TestDatabase> {
  const database = openTestDatabase();
  enableForeignKeys(database.connection);
  await database.migrate(loadProjectMigrations());
  return database;
}

/** Reads drizzle-kit output the same way its generated migrations.js assembles it. */
function loadGeneratedMigrations(directory: string): GeneratedMigrations {
  const journal = JSON.parse(
    fs.readFileSync(path.join(directory, 'meta', '_journal.json'), 'utf8'),
  ) as { entries: MigrationEntry[] };

  const migrations = Object.fromEntries(
    journal.entries.map((entry) => [
      migrationKey(entry.idx),
      fs.readFileSync(path.join(directory, `${entry.tag}.sql`), 'utf8'),
    ]),
  );

  return { journal, migrations };
}

/** Returns a copy of `base` with one more migration appended after the last one. */
export function appendMigration(
  base: GeneratedMigrations,
  migration: { tag: string; sql: string; when: number },
): GeneratedMigrations {
  const idx = base.journal.entries.length;
  return {
    journal: {
      entries: [
        ...base.journal.entries,
        { idx, when: migration.when, tag: migration.tag, breakpoints: true },
      ],
    },
    migrations: { ...base.migrations, [migrationKey(idx)]: migration.sql },
  };
}

export function tableNames(database: TestDatabase): string[] {
  return database.connection
    .getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
    .map((row) => row.name);
}
