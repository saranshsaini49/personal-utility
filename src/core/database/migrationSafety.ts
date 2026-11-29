import type { SqliteConnection } from './foreignKeys';

/** Table in which Drizzle's migrator records applied migrations (its default name). */
export const MIGRATIONS_TABLE = '__drizzle_migrations';

export interface MigrationBundle {
  journal: { entries: readonly { idx: number; when: number; tag: string }[] };
  migrations: Readonly<Record<string, string>>;
}

/** Key under which Drizzle Kit's generated `migrations.js` stores the SQL for a journal index. */
export function migrationKey(idx: number): string {
  return `m${String(idx).padStart(4, '0')}`;
}

/**
 * Returns a description of every way the journal breaks the rules the Drizzle
 * migrator relies on. An empty array means the journal is safe to apply.
 *
 * Drizzle only compares each migration's `when` timestamp with the newest applied one.
 * A migration with an older timestamp is skipped without any error, so timestamps
 * must strictly increase in journal order.
 */
export function findMigrationJournalProblems({ journal, migrations }: MigrationBundle): string[] {
  const problems: string[] = [];
  const tags = new Set<string>();

  journal.entries.forEach((entry, position) => {
    if (entry.idx !== position) {
      problems.push(`Entry "${entry.tag}" has idx ${entry.idx}; expected ${position}.`);
    }
    if (tags.has(entry.tag)) {
      problems.push(`Tag "${entry.tag}" appears more than once.`);
    }
    tags.add(entry.tag);

    const previous = journal.entries[position - 1];
    if (previous && entry.when <= previous.when) {
      problems.push(
        `Entry "${entry.tag}" (when=${entry.when}) is not newer than "${previous.tag}" ` +
          `(when=${previous.when}); Drizzle would skip it on databases that applied "${previous.tag}".`,
      );
    }
    if (!migrations[migrationKey(entry.idx)]) {
      problems.push(`Entry "${entry.tag}" has no SQL in migrations.js.`);
    }
  });

  const expectedKeys = new Set(journal.entries.map((entry) => migrationKey(entry.idx)));
  for (const key of Object.keys(migrations)) {
    if (!expectedKeys.has(key)) {
      problems.push(`migrations.js contains ${key}, which is not in the journal.`);
    }
  }

  return problems;
}

/** Throws if the journal is not safe to apply. */
export function assertValidMigrationJournal(bundle: MigrationBundle): void {
  const problems = findMigrationJournalProblems(bundle);
  if (problems.length > 0) {
    throw new Error(`Invalid migration journal:\n- ${problems.join('\n- ')}`);
  }
}

/**
 * Throws unless the database has recorded exactly the migrations in the journal.
 *
 * Run after migrating. Fewer records than journal entries means Drizzle skipped a
 * migration (older timestamp). More records means the database was written by a
 * newer version of the app. Either way the schema cannot be trusted.
 */
export function assertAllMigrationsApplied(
  connection: SqliteConnection,
  { journal }: MigrationBundle,
): void {
  const [row] = connection.getAllSync<{ applied: number }>(
    `SELECT COUNT(*) AS applied FROM "${MIGRATIONS_TABLE}";`,
  );
  const applied = row?.applied ?? 0;
  const expected = journal.entries.length;

  if (applied < expected) {
    throw new Error(
      `${expected - applied} migration(s) were not applied (${applied} of ${expected} recorded).`,
    );
  }
  if (applied > expected) {
    throw new Error(
      `Database records ${applied} migrations but this app knows ${expected}. ` +
        'It was likely written by a newer version of the app.',
    );
  }
}
