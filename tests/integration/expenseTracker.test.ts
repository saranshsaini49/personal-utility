/**
 * REAL SQLite (better-sqlite3) with the committed migrations and Drizzle's real expo migrator:
 * Expense Tracker repositories, constraints, seeding and the upgrade from 0008.
 * It does not exercise native expo-sqlite.
 */
import { enableForeignKeys } from '@/core/database/foreignKeys';
import {
  createBudgetsRepository,
  type BudgetsRepository,
} from '@/features/expense-tracker/data/budgets.repository';
import {
  createCategoriesRepository,
  type CategoriesRepository,
} from '@/features/expense-tracker/data/categories.repository';
import {
  createTransactionsRepository,
  type TransactionsRepository,
} from '@/features/expense-tracker/data/transactions.repository';
import { budgetOverview } from '@/features/expense-tracker/domain/budgets';
import { isTrackerError, type TrackerErrorCode } from '@/features/expense-tracker/domain/errors';
import type { TransactionType } from '@/features/expense-tracker/domain/models/category';
import type { TransactionInput } from '@/features/expense-tracker/domain/models/transaction';
import { summarizeMonth } from '@/features/expense-tracker/domain/summary';

import {
  loadProjectMigrations,
  openMigratedProjectDatabase,
  openTestDatabase,
  type GeneratedMigrations,
  type TestDatabase,
} from './helpers/sqlite';

async function expectTrackerError(promise: Promise<unknown>, code: TrackerErrorCode) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(isTrackerError(error, code)).toBe(true);
}

/** The first `count` committed migrations, as an older app version shipped them. */
function firstMigrations(all: GeneratedMigrations, count: number): GeneratedMigrations {
  const entries = all.journal.entries.slice(0, count);
  return {
    journal: { entries },
    migrations: Object.fromEntries(
      Object.entries(all.migrations).filter((_, index) => index < count),
    ),
  };
}

describe('expense tracker (real SQLite)', () => {
  let database: TestDatabase;
  let categories: CategoriesRepository;
  let transactions: TransactionsRepository;
  let budgets: BudgetsRepository;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    categories = createCategoriesRepository(database.db);
    transactions = createTransactionsRepository(database.db);
    budgets = createBudgetsRepository(database.db);
  });

  afterEach(() => database.close());

  const categoryId = async (type: TransactionType, name: string) => {
    const match = (await categories.list()).find((c) => c.type === type && c.name === name);
    if (!match) throw new Error(`no ${type} category ${name}`);
    return match.id;
  };

  const add = async (overrides: Partial<TransactionInput> & Pick<TransactionInput, 'categoryId'>) =>
    transactions.create({
      type: 'expense',
      amountPaise: 10_000,
      title: 'Something',
      date: '2026-11-15',
      notes: null,
      ...overrides,
    });

  const monthSummary = async (month: string) =>
    summarizeMonth(await transactions.monthTotals(month));

  describe('default categories', () => {
    it('seeds 12 expense and 6 income categories, once', async () => {
      const all = await categories.list();
      expect(all.filter((c) => c.type === 'expense')).toHaveLength(12);
      expect(
        all
          .filter((c) => c.type === 'income')
          .map((c) => c.name)
          .sort(),
      ).toEqual(['Business', 'Freelance', 'Gifts', 'Investment Income', 'Other', 'Salary']);
      expect(all.every((c) => !c.isArchived && c.transactionCount === 0)).toBe(true);
    });

    it('does not reseed or overwrite user changes when the app starts again', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const rent = await categoryId('expense', 'Rent');
      await categories.update(food, { name: 'Eating out', type: 'expense' });
      await categories.setArchived(rent, true);
      await categories.remove(await categoryId('expense', 'Education'));

      // A restart runs the migrator again on the same database.
      await database.migrate(loadProjectMigrations());

      const all = await categories.list();
      expect(all).toHaveLength(17);
      expect(all.filter((c) => c.name === 'Food & Dining')).toHaveLength(0);
      expect(all.find((c) => c.id === food)?.name).toBe('Eating out');
      expect(all.find((c) => c.id === rent)?.isArchived).toBe(true);
      expect(all.some((c) => c.name === 'Education')).toBe(false);
    });
  });

  describe('money and summaries', () => {
    it('stores exact integer paise and totals each month by local date', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const rent = await categoryId('expense', 'Rent');
      const salary = await categoryId('income', 'Salary');

      await add({ categoryId: food, amountPaise: 12_550, date: '2026-10-31' }); // October
      await add({ categoryId: food, amountPaise: 1, date: '2026-11-01' });
      await add({ categoryId: food, amountPaise: 29, date: '2026-11-30' });
      await add({ categoryId: rent, amountPaise: 2_500_000, date: '2026-11-30' });
      await add({ type: 'income', categoryId: salary, amountPaise: 8_000_050, date: '2026-11-01' });
      await add({ categoryId: food, amountPaise: 999, date: '2026-12-01' }); // December

      const november = await monthSummary('2026-11');
      expect(november).toMatchObject({
        incomePaise: 8_000_050,
        expensePaise: 2_500_030,
        netPaise: 5_500_020,
        transactionCount: 4,
      });
      expect(november.expenseByCategory.map((s) => [s.category.id, s.totalPaise, s.count])).toEqual(
        [
          [rent, 2_500_000, 1],
          [food, 30, 2],
        ],
      );
      expect((await monthSummary('2026-10')).expensePaise).toBe(12_550);
      expect((await monthSummary('2026-12')).expensePaise).toBe(999);
      expect(
        database.sqlite
          .prepare(
            "SELECT COUNT(*) AS n FROM tracker_transactions WHERE typeof(amount_paise) <> 'integer'",
          )
          .get(),
      ).toEqual({ n: 0 });
    });

    it('updates totals immediately when a transaction is edited or deleted', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const travel = await categoryId('expense', 'Travel');
      const salary = await categoryId('income', 'Salary');
      const lunch = await add({ categoryId: food, amountPaise: 50_000 });
      const pay = await add({ type: 'income', categoryId: salary, amountPaise: 100_000 });

      await transactions.update(lunch.id, {
        type: 'expense',
        amountPaise: 75_025,
        title: 'Team lunch',
        categoryId: travel,
        date: '2026-11-20',
        notes: 'Client visit',
      });
      let november = await monthSummary('2026-11');
      expect(november).toMatchObject({ expensePaise: 75_025, netPaise: 24_975 });
      expect(november.expenseByCategory.map((s) => s.category.id)).toEqual([travel]);

      // Moving a transaction to another month moves its amount with it.
      await transactions.update(lunch.id, { ...(await toInput(lunch.id)), date: '2026-12-02' });
      expect((await monthSummary('2026-11')).expensePaise).toBe(0);
      expect((await monthSummary('2026-12')).expensePaise).toBe(75_025);

      await transactions.remove(pay.id);
      november = await monthSummary('2026-11');
      expect(november).toMatchObject({ incomePaise: 0, netPaise: 0, transactionCount: 0 });
      await expectTrackerError(transactions.remove(pay.id), 'not-found');
    });

    async function toInput(id: number): Promise<TransactionInput> {
      const t = (await transactions.findById(id))!;
      return {
        type: t.type,
        amountPaise: t.amountPaise,
        title: t.title,
        categoryId: t.category.id,
        date: t.date,
        notes: t.notes,
      };
    }

    it('rejects invalid amounts, types and dates in SQLite itself', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const salary = await categoryId('income', 'Salary');
      const insert = (type: string, amount: unknown, category: number, date = '2026-11-01') =>
        database.sqlite
          .prepare(
            'INSERT INTO tracker_transactions (type, amount_paise, category_id, title, transaction_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0)',
          )
          .run(type, amount, category, 'x', date);

      expect(() => insert('expense', 12.5, food)).toThrow(/tracker_transactions_amount_valid/);
      expect(() => insert('expense', 0, food)).toThrow(/tracker_transactions_amount_valid/);
      expect(() => insert('expense', -100, food)).toThrow(/tracker_transactions_amount_valid/);
      expect(() => insert('expense', 1_000_000_001, food)).toThrow(
        /tracker_transactions_amount_valid/,
      );
      expect(() => insert('expense', 100, food, '2026-02-30')).toThrow(
        /tracker_transactions_date_valid/,
      );
      // The composite foreign key ties a transaction's type to its category's type.
      expect(() => insert('expense', 100, salary)).toThrow(/FOREIGN KEY/);
      expect(() => insert('expense', 100, 9999)).toThrow(/FOREIGN KEY/);
      expect(() => insert('transfer', 100, food)).toThrow(/CHECK constraint failed/);
      insert('expense', 1_000_000_000, food);
    });
  });

  describe('history', () => {
    it('lists newest first with a stable order for the same day, and pages', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const a = await add({ categoryId: food, title: 'A', date: '2026-11-10' });
      const b = await add({ categoryId: food, title: 'B', date: '2026-11-12' });
      const c = await add({ categoryId: food, title: 'C', date: '2026-11-10' });

      const all = await transactions.list({}, 10);
      expect(all.items.map((t) => t.id)).toEqual([b.id, c.id, a.id]);
      expect(all.hasMore).toBe(false);

      const first = await transactions.list({}, 2);
      expect(first.items.map((t) => t.id)).toEqual([b.id, c.id]);
      expect(first.hasMore).toBe(true);
    });

    it('searches titles literally and filters by type, category and dates', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const travel = await categoryId('expense', 'Travel');
      const salary = await categoryId('income', 'Salary');
      const lunch = await add({ categoryId: food, title: 'Lunch 50% off', date: '2026-11-03' });
      await add({ categoryId: food, title: 'Lunch_box', date: '2026-11-04' });
      const cab = await add({ categoryId: travel, title: 'Cab', date: '2026-11-20' });
      const pay = await add({
        type: 'income',
        categoryId: salary,
        title: 'Pay',
        date: '2026-12-01',
      });

      const ids = async (filters: Parameters<TransactionsRepository['list']>[0]) =>
        (await transactions.list(filters, 50)).items.map((t) => t.id);

      expect(await ids({ search: '50%' })).toEqual([lunch.id]);
      expect(await ids({ search: 'LUNCH' })).toHaveLength(2);
      expect(await ids({ type: 'income' })).toEqual([pay.id]);
      expect(await ids({ type: 'expense', categoryId: travel })).toEqual([cab.id]);
      expect(await ids({ from: '2026-11-05', to: '2026-11-30' })).toEqual([cab.id]);
      expect(await ids({ search: 'nothing' })).toEqual([]);
    });
  });

  describe('categories', () => {
    it('keeps names unique per type, ignoring case and spacing', async () => {
      await expectTrackerError(
        categories.create({ name: 'groceries', type: 'expense' }),
        'duplicate-name',
      );
      await categories.create({ name: 'Groceries', type: 'income' }); // other type is fine
      const pets = await categories.create({ name: 'Pets', type: 'expense' });
      await expectTrackerError(
        categories.update(pets.id, { name: '  RENT ', type: 'expense' }),
        'duplicate-name',
      );
    });

    it('archived categories stay on history but cannot be picked for new transactions', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const travel = await categoryId('expense', 'Travel');
      const lunch = await add({ categoryId: food });
      await categories.setArchived(food, true);

      await expectTrackerError(add({ categoryId: food }), 'category-archived');
      expect((await transactions.findById(lunch.id))!.category).toEqual({
        id: food,
        name: 'Food & Dining',
        isArchived: true,
      });
      // Editing may keep the archived category, but not move to another archived one.
      await transactions.update(lunch.id, {
        type: 'expense',
        amountPaise: 20_000,
        title: 'Lunch',
        categoryId: food,
        date: '2026-11-15',
        notes: null,
      });
      await categories.setArchived(travel, true);
      await expectTrackerError(
        transactions.update(lunch.id, {
          type: 'expense',
          amountPaise: 20_000,
          title: 'Lunch',
          categoryId: travel,
          date: '2026-11-15',
          notes: null,
        }),
        'category-archived',
      );
    });

    it('rejects a category of the wrong type for a transaction', async () => {
      await expectTrackerError(
        add({ type: 'income', categoryId: await categoryId('expense', 'Rent') }),
        'category-type-mismatch',
      );
      await expectTrackerError(add({ categoryId: 99_999 }), 'category-missing');
    });

    it('only deletes or retypes categories nothing uses', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      await add({ categoryId: food });
      await add({ categoryId: food });
      // Counts are per category: another category with an id equal to a transaction id stays 0.
      const usage = await categories.list();
      expect(usage.find((c) => c.id === food)).toMatchObject({
        transactionCount: 2,
        budgetCount: 0,
      });
      expect(usage.filter((c) => c.id !== food).every((c) => c.transactionCount === 0)).toBe(true);
      await expectTrackerError(categories.remove(food), 'category-in-use');
      await expectTrackerError(
        categories.update(food, { name: 'Food & Dining', type: 'income' }),
        'category-in-use',
      );
      expect(() =>
        database.sqlite.prepare('DELETE FROM tracker_categories WHERE id = ?').run(food),
      ).toThrow(/FOREIGN KEY/);
      expect(() =>
        database.sqlite
          .prepare("UPDATE tracker_categories SET type = 'income' WHERE id = ?")
          .run(food),
      ).toThrow(/FOREIGN KEY/);

      const health = await categoryId('expense', 'Health');
      await budgets.create({ categoryId: health, month: '2026-11', amountPaise: 100 });
      await expectTrackerError(categories.remove(health), 'category-in-use');

      const unused = await categories.create({ name: 'Pets', type: 'expense' });
      await categories.update(unused.id, { name: 'Pets', type: 'income' });
      expect((await categories.findById(unused.id))!.type).toBe('income');
      await categories.remove(unused.id);
      expect(await categories.findById(unused.id)).toBeNull();
    });
  });

  describe('budgets', () => {
    it('counts only the month’s expenses in that category, and keeps months independent', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const rent = await categoryId('expense', 'Rent');
      const salary = await categoryId('income', 'Salary');
      const budget = await budgets.create({
        categoryId: food,
        month: '2026-11',
        amountPaise: 1_000_000,
      });

      await add({ categoryId: food, amountPaise: 300_000, date: '2026-11-01' });
      await add({ categoryId: food, amountPaise: 500_000, date: '2026-11-30' });
      await add({ categoryId: food, amountPaise: 999_999, date: '2026-10-31' }); // other month
      await add({ categoryId: food, amountPaise: 999_999, date: '2026-12-01' }); // other month
      await add({ categoryId: rent, amountPaise: 2_000_000, date: '2026-11-05' }); // unbudgeted
      await add({ type: 'income', categoryId: salary, amountPaise: 5_000_000, date: '2026-11-05' });

      const november = budgetOverview(await budgets.forMonth('2026-11'));
      expect(november.lines).toHaveLength(1);
      expect(november.lines[0]).toMatchObject({ id: budget.id, spentPaise: 800_000 });
      expect(november.lines[0]!.progress).toMatchObject({ usedBp: 8_000, status: 'near' });
      expect(november).toMatchObject({
        budgetedPaise: 1_000_000,
        budgetedSpentPaise: 800_000,
        unbudgetedSpentPaise: 2_000_000,
      });

      // No carry-forward: other months have no budgets until one is created for them.
      expect((await budgets.forMonth('2026-12')).budgets).toEqual([]);
      await budgets.create({ categoryId: food, month: '2026-12', amountPaise: 50_000 });
      const december = budgetOverview(await budgets.forMonth('2026-12'));
      expect(december.lines[0]!.progress).toMatchObject({
        spentPaise: 999_999,
        overPaise: 949_999,
        status: 'over',
      });
      expect((await budgets.forMonth('2026-11')).budgets[0]!.amountPaise).toBe(1_000_000);
    });

    it('allows one budget per category per month and edits its amount', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      const budget = await budgets.create({ categoryId: food, month: '2026-11', amountPaise: 100 });
      await expectTrackerError(
        budgets.create({ categoryId: food, month: '2026-11', amountPaise: 200 }),
        'duplicate-budget',
      );
      expect((await budgets.updateAmount(budget.id, 12_550)).amountPaise).toBe(12_550);
      await budgets.remove(budget.id);
      expect(await budgets.findById(budget.id)).toBeNull();
      await expectTrackerError(budgets.updateAmount(budget.id, 1), 'not-found');
    });

    it('keeps budgets of archived categories but blocks new ones, and refuses income categories', async () => {
      const food = await categoryId('expense', 'Food & Dining');
      await budgets.create({ categoryId: food, month: '2026-11', amountPaise: 100 });
      await add({ categoryId: food, amountPaise: 40, date: '2026-11-02' });
      await categories.setArchived(food, true);

      const november = await budgets.forMonth('2026-11');
      expect(november.budgets[0]).toMatchObject({
        spentPaise: 40,
        category: { id: food, isArchived: true },
      });
      await expectTrackerError(
        budgets.create({ categoryId: food, month: '2026-12', amountPaise: 100 }),
        'category-archived',
      );
      await expectTrackerError(
        budgets.create({
          categoryId: await categoryId('income', 'Salary'),
          month: '2026-11',
          amountPaise: 100,
        }),
        'not-expense-category',
      );
      const insert = (category: number, month: string, amount: unknown) =>
        database.sqlite
          .prepare(
            'INSERT INTO tracker_budgets (category_id, month, amount_paise, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
          )
          .run(category, month, amount);
      const rent = await categoryId('expense', 'Rent');
      expect(() => insert(rent, '2026-13', 100)).toThrow(/tracker_budgets_month_valid/);
      expect(() => insert(rent, '2026-1', 100)).toThrow(/tracker_budgets_month_valid/);
      expect(() => insert(rent, '2026-11', 99.5)).toThrow(/tracker_budgets_amount_valid/);
      const salary = await categoryId('income', 'Salary');
      expect(() => insert(salary, '2026-11', 100)).toThrow(/FOREIGN KEY/);
    });
  });
});

describe('expense tracker migrations (real SQLite)', () => {
  it('upgrades a database with migrations 0000-0008 and data from every module', async () => {
    const all = loadProjectMigrations();
    const database = openTestDatabase();
    try {
      enableForeignKeys(database.connection);
      await database.migrate(firstMigrations(all, 9));

      database.sqlite.exec(`
        INSERT INTO books (title, author, total_pages, current_page, created_at, updated_at)
          VALUES ('Dune', 'Frank Herbert', 412, 120, 1, 1);
        INSERT INTO people (name, name_key, is_self, created_at, updated_at)
          VALUES ('Asha', 'asha', 1, 1, 1), ('Rahul', 'rahul', 0, 1, 1);
        INSERT INTO expense_groups (name, created_at, updated_at) VALUES ('Goa', 1, 1);
        INSERT INTO expense_group_members (group_id, person_id, created_at) VALUES (1, 1, 1), (1, 2, 1);
        INSERT INTO shared_expenses (group_id, description, amount_paise, expense_date, split_method, created_at, updated_at)
          VALUES (1, 'Dinner', 1000, '2026-03-01', 'equal', 1, 1);
        INSERT INTO shared_expense_payers (expense_id, person_id, amount_paise) VALUES (1, 1, 1000);
        INSERT INTO shared_expense_shares (expense_id, person_id, amount_paise) VALUES (1, 1, 500), (1, 2, 500);
        INSERT INTO shared_settlements (group_id, from_person_id, to_person_id, amount_paise, settlement_date, created_at, updated_at)
          VALUES (1, 2, 1, 500, '2026-03-02', 1, 1);
        INSERT INTO habits (name, schedule_days, start_date, created_at, updated_at)
          VALUES ('Read', 127, '2026-11-01', 1, 1);
        INSERT INTO habit_completions (habit_id, completed_on, created_at) VALUES (1, '2026-11-02', 1);
      `);
      const tables = [
        'books',
        'people',
        'expense_groups',
        'expense_group_members',
        'shared_expenses',
        'shared_expense_payers',
        'shared_expense_shares',
        'shared_settlements',
        'habits',
        'habit_completions',
      ];
      const snapshot = () =>
        tables.map((table) => database.sqlite.prepare(`SELECT * FROM ${table} ORDER BY id`).all());
      const before = snapshot();
      const triggersBefore = database.sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name")
        .all();

      await database.migrate(all);

      expect(snapshot()).toEqual(before);
      expect(
        database.sqlite
          .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name")
          .all(),
      ).toEqual(triggersBefore);
      expect(
        database.sqlite.prepare('SELECT COUNT(*) AS n FROM __drizzle_migrations').get(),
      ).toEqual({
        n: all.journal.entries.length,
      });
      expect(database.sqlite.prepare('SELECT COUNT(*) AS n FROM tracker_categories').get()).toEqual(
        {
          n: 18,
        },
      );
      expect(database.sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      expect(database.sqlite.prepare('PRAGMA integrity_check').get()).toEqual({
        integrity_check: 'ok',
      });
      expect(database.sqlite.pragma('foreign_keys', { simple: true })).toBe(1);

      // The tracker works on the upgraded database.
      const repo = createTransactionsRepository(database.db);
      const rent = (await createCategoriesRepository(database.db).list()).find(
        (c) => c.name === 'Rent',
      )!;
      await repo.create({
        type: 'expense',
        amountPaise: 2_500_000,
        title: 'November rent',
        categoryId: rent.id,
        date: '2026-11-01',
        notes: null,
      });
      expect(summarizeMonth(await repo.monthTotals('2026-11')).expensePaise).toBe(2_500_000);
    } finally {
      database.close();
    }
  });
});
