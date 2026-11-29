/** Pure logic. The connection is a hand-written fake, so this is a logic test, not a SQLite test. */
import {
  assertAllMigrationsApplied,
  assertValidMigrationJournal,
  findMigrationJournalProblems,
  migrationKey,
  type MigrationBundle,
} from '@/core/database/migrationSafety';

import projectMigrations from '../../../drizzle/migrations';

function bundle(whens: number[]): MigrationBundle {
  const entries = whens.map((when, idx) => ({ idx, when, tag: `${migrationKey(idx)}_tag` }));
  return {
    journal: { entries },
    migrations: Object.fromEntries(entries.map((e) => [migrationKey(e.idx), 'SELECT 1;'])),
  };
}

function connectionWithAppliedCount(applied: number) {
  return {
    execSync: jest.fn(),
    getAllSync: jest.fn().mockReturnValue([{ applied }]),
  };
}

describe('findMigrationJournalProblems', () => {
  it('accepts an empty journal', () => {
    expect(findMigrationJournalProblems(bundle([]))).toEqual([]);
  });

  it('accepts strictly increasing timestamps', () => {
    expect(findMigrationJournalProblems(bundle([100, 200, 300]))).toEqual([]);
  });

  it('rejects a timestamp older than the previous migration', () => {
    expect(findMigrationJournalProblems(bundle([100, 300, 200]))).toEqual([
      expect.stringContaining('is not newer than'),
    ]);
  });

  it('rejects equal timestamps', () => {
    expect(findMigrationJournalProblems(bundle([100, 100]))).toHaveLength(1);
  });

  it('rejects an idx that does not match its position', () => {
    const broken = bundle([100, 200]);
    broken.journal.entries[1]!.idx = 5;

    expect(findMigrationJournalProblems(broken).join()).toContain('expected 1');
  });

  it('rejects duplicate tags', () => {
    const broken = bundle([100, 200]);
    broken.journal.entries[1]!.tag = broken.journal.entries[0]!.tag;

    expect(findMigrationJournalProblems(broken).join()).toContain('more than once');
  });

  it('rejects an entry without SQL and SQL without an entry', () => {
    const missing = bundle([100]);
    delete (missing.migrations as Record<string, string>)[migrationKey(0)];
    const extra = bundle([100]);
    (extra.migrations as Record<string, string>)[migrationKey(7)] = 'SELECT 1;';

    expect(findMigrationJournalProblems(missing).join()).toContain('has no SQL');
    expect(findMigrationJournalProblems(extra).join()).toContain('not in the journal');
  });

  it('throws one error listing every problem', () => {
    expect(() => assertValidMigrationJournal(bundle([200, 100]))).toThrow(
      /Invalid migration journal/,
    );
  });
});

describe('assertAllMigrationsApplied', () => {
  it('passes when applied records match the journal', () => {
    expect(() =>
      assertAllMigrationsApplied(connectionWithAppliedCount(2), bundle([100, 200])),
    ).not.toThrow();
  });

  it('fails when a migration was skipped', () => {
    expect(() =>
      assertAllMigrationsApplied(connectionWithAppliedCount(1), bundle([100, 200])),
    ).toThrow(/1 migration\(s\) were not applied/);
  });

  it('fails when the database is ahead of the app', () => {
    expect(() =>
      assertAllMigrationsApplied(connectionWithAppliedCount(3), bundle([100, 200])),
    ).toThrow(/newer version/);
  });
});

describe('committed project migrations (drizzle/migrations.js)', () => {
  it('has a journal that is safe to apply: ordered, complete and consistent', () => {
    expect(findMigrationJournalProblems(projectMigrations)).toEqual([]);
  });
});
