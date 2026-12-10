/** REAL SQLite with all committed migrations (0000-0008): habits repository and constraints. */
import {
  createHabitsRepository,
  type HabitsRepository,
} from '@/features/habits/data/habits.repository';
import { isHabitError, type HabitError } from '@/features/habits/domain/models/habit';
import { EVERY_DAY, maskFromWeekdays } from '@/features/habits/domain/schedule';

import { openMigratedProjectDatabase, type TestDatabase } from './helpers/sqlite';

const MON = '2026-11-30';
const TUE = '2026-12-01';
const WED = '2026-12-02';

async function expectHabitError(promise: Promise<unknown>, code: HabitError['code']) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(isHabitError(error, code)).toBe(true);
}

describe('habits (real SQLite)', () => {
  let database: TestDatabase;
  let repo: HabitsRepository;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    repo = createHabitsRepository(database.db);
  });

  afterEach(() => database.close());

  const rows = () =>
    database.connection.getAllSync<{ n: number }>('SELECT COUNT(*) AS n FROM habit_completions')[0]!
      .n;

  it('prevents duplicate completions and undoes exactly one day', async () => {
    const habit = await repo.create(
      { name: 'Read', description: null, scheduleDays: EVERY_DAY },
      MON,
    );

    await repo.setCompletion(habit.id, MON, true, TUE);
    await repo.setCompletion(habit.id, MON, true, TUE); // second tap: no duplicate
    await repo.setCompletion(habit.id, TUE, true, TUE);
    expect(rows()).toBe(2);
    expect(() =>
      database.sqlite
        .prepare(
          'INSERT INTO habit_completions (habit_id, completed_on, created_at) VALUES (?, ?, 0)',
        )
        .run(habit.id, MON),
    ).toThrow(/UNIQUE constraint failed/);

    await repo.setCompletion(habit.id, TUE, false, TUE);
    expect((await repo.findDetails(habit.id))!.completions).toEqual([MON]);
    await repo.setCompletion(habit.id, TUE, false, TUE); // undo twice is harmless
    expect(rows()).toBe(1);
  });

  it('only changes scheduled days between the start date and today', async () => {
    const habit = await repo.create(
      { name: 'Run', description: null, scheduleDays: maskFromWeekdays([0, 2]) },
      TUE,
    );

    await expectHabitError(repo.setCompletion(habit.id, TUE, true, WED), 'not-scheduled');
    await expectHabitError(repo.setCompletion(habit.id, MON, true, WED), 'before-start');
    await expectHabitError(repo.setCompletion(habit.id, '2026-12-07', true, WED), 'future');
    await repo.setCompletion(habit.id, WED, true, WED);
    expect(rows()).toBe(1);
  });

  it('archiving keeps history, removes it from the active list, and blocks changes until restored', async () => {
    const habit = await repo.create(
      { name: 'Read', description: null, scheduleDays: EVERY_DAY },
      MON,
    );
    await repo.setCompletion(habit.id, MON, true, MON);
    await repo.setArchived(habit.id, true);

    expect(await repo.list()).toEqual([]);
    expect((await repo.list(true))[0]).toMatchObject({ id: habit.id, completions: [MON] });
    await expectHabitError(repo.setCompletion(habit.id, MON, false, MON), 'archived');
    expect(() => database.sqlite.prepare('DELETE FROM habit_completions').run()).toThrow(
      /habits:archived/,
    );

    await repo.setArchived(habit.id, false);
    await repo.setCompletion(habit.id, MON, false, MON);
    expect(rows()).toBe(0);
  });

  it('editing keeps the id, start date and completions', async () => {
    const habit = await repo.create(
      { name: 'Read', description: null, scheduleDays: EVERY_DAY },
      MON,
    );
    await repo.setCompletion(habit.id, MON, true, MON);

    const updated = await repo.update(habit.id, {
      name: 'Read 20 pages',
      description: 'Before bed',
      scheduleDays: maskFromWeekdays([0]),
    });

    expect(updated).toMatchObject({ id: habit.id, startDate: MON, name: 'Read 20 pages' });
    expect((await repo.findDetails(habit.id))!.completions).toEqual([MON]);
  });

  it('enforces schedule, date and history rules in SQLite', async () => {
    const insertHabit = (mask: unknown, start = MON) =>
      database.sqlite
        .prepare(
          'INSERT INTO habits (name, schedule_days, start_date, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
        )
        .run('X', mask, start);
    expect(() => insertHabit(0)).toThrow(/habits_schedule_valid/);
    expect(() => insertHabit(128)).toThrow(/habits_schedule_valid/);
    expect(() => insertHabit(3, '2026-02-30')).toThrow(/habits_start_date_valid/);
    const id = Number(insertHabit(EVERY_DAY).lastInsertRowid);
    const complete = (day: string) =>
      database.sqlite
        .prepare(
          'INSERT INTO habit_completions (habit_id, completed_on, created_at) VALUES (?, ?, 0)',
        )
        .run(id, day);
    expect(() => complete('2026-11-29')).toThrow(/habits:before-start/);
    expect(() => complete('30/11/2026')).toThrow(/habit_completions_date_valid/);
    complete(MON);
    expect(() => database.sqlite.prepare('DELETE FROM habits WHERE id = ?').run(id)).toThrow(
      /FOREIGN KEY/,
    );
  });
});
