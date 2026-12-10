/** Pure domain logic: money parsing, summaries, budgets, months and validation. No database. */
import {
  budgetOverview,
  budgetProgress,
  budgetStatus,
} from '@/features/expense-tracker/domain/budgets';
import type { BudgetWithSpending } from '@/features/expense-tracker/domain/models/budget';
import {
  selectableCategories,
  type Category,
} from '@/features/expense-tracker/domain/models/category';
import {
  addMonths,
  formatMonth,
  isYearMonth,
  monthOf,
  monthRange,
  parseMonthParam,
} from '@/features/expense-tracker/domain/months';
import {
  basisPoints,
  summarizeMonth,
  toSafePaise,
  type CategoryTotal,
} from '@/features/expense-tracker/domain/summary';
import { parseAmount } from '@/features/expense-tracker/domain/validation/amount';
import { validateBudget } from '@/features/expense-tracker/domain/validation/budgetValidation';
import { validateCategory } from '@/features/expense-tracker/domain/validation/categoryValidation';
import {
  emptyTransactionForm,
  firstInvalidField,
  TRANSACTION_FIELDS,
  validateTransaction,
} from '@/features/expense-tracker/domain/validation/transactionValidation';
import {
  toTransactionFilters,
  NO_FILTERS,
} from '@/features/expense-tracker/presentation/historyFilters';
import { formatRupees, MAX_AMOUNT_PAISE, paiseToInput } from '@/shared/money';

const amount = (text: string) => {
  const result = parseAmount(text);
  return result.ok ? result.value : result.error;
};

describe('money', () => {
  it('converts rupee text straight to integer paise', () => {
    expect(amount('100')).toBe(10_000);
    expect(amount('125.50')).toBe(12_550);
    expect(amount('125.5')).toBe(12_550);
    expect(amount('0.01')).toBe(1);
    expect(amount('₹1,25,000.75')).toBe(12_500_075);
    expect(amount(' 42 ')).toBe(4_200);
  });

  it('has none of the floating-point errors of multiplying by 100', () => {
    // 0.29 * 100 === 28.999999999999996 and 1.15 * 100 === 114.99999999999999 in JavaScript.
    expect(0.29 * 100).not.toBe(29);
    expect(amount('0.29')).toBe(29);
    expect(amount('1.15')).toBe(115);
    expect(amount('19.99')).toBe(1_999);
    for (const value of ['0.29', '1.15', '19.99', '125.50', '99999.99']) {
      expect(Number.isInteger(amount(value))).toBe(true);
    }
  });

  it('accepts the largest amount and rejects anything bigger', () => {
    expect(amount('10000000')).toBe(MAX_AMOUNT_PAISE);
    expect(amount('10000000.01')).toBe('The amount can be at most ₹1,00,00,000.00.');
    expect(amount('999999999')).toBe('Use a number with up to 2 decimals, like 125.50');
  });

  it('rejects zero, negatives, more than two decimals and non-numbers', () => {
    expect(amount('')).toBe('Enter an amount.');
    expect(amount('0')).toBe('The amount must be more than ₹0.');
    expect(amount('0.00')).toBe('The amount must be more than ₹0.');
    for (const bad of ['-5', '125.505', '1e3', 'abc', '12.3.4', '.5']) {
      expect(amount(bad)).toBe('Use a number with up to 2 decimals, like 125.50');
    }
  });

  it('formats paise without losing precision, with Indian grouping', () => {
    expect(formatRupees(1)).toBe('₹0.01');
    expect(formatRupees(12_550)).toBe('₹125.50');
    expect(formatRupees(MAX_AMOUNT_PAISE)).toBe('₹1,00,00,000.00');
    expect(formatRupees(-30_000)).toBe('-₹300.00');
    expect(paiseToInput(12_550)).toBe('125.50');
    expect(paiseToInput(10_000)).toBe('100');
  });

  it('refuses amounts read from SQLite that JavaScript cannot represent exactly', () => {
    expect(toSafePaise(12_550)).toBe(12_550);
    expect(toSafePaise(BigInt(5))).toBe(5);
    expect(() => toSafePaise(2 ** 53)).toThrow(RangeError);
    expect(() => toSafePaise(12.5)).toThrow(RangeError);
    expect(() => toSafePaise(null)).toThrow(RangeError);
  });
});

const category = (id: number, name: string, isArchived = false) => ({ id, name, isArchived });
const total = (
  type: CategoryTotal['type'],
  id: number,
  name: string,
  totalPaise: number,
  count = 1,
): CategoryTotal => ({ type, category: category(id, name), totalPaise, count });

describe('monthly summary', () => {
  it('totals income and expenses, nets them, and ranks categories', () => {
    const summary = summarizeMonth([
      total('expense', 1, 'Rent', 2_000_000),
      total('expense', 2, 'Food', 500_050, 3),
      total('expense', 3, 'Bills', 500_050, 2),
      total('income', 10, 'Salary', 5_000_000),
      total('income', 11, 'Gifts', 1),
    ]);

    expect(summary).toMatchObject({
      incomePaise: 5_000_001,
      expensePaise: 3_000_100,
      netPaise: 1_999_901,
      transactionCount: 8,
    });
    // Largest first; equal totals alphabetical.
    expect(summary.expenseByCategory.map((share) => share.category.name)).toEqual([
      'Rent',
      'Bills',
      'Food',
    ]);
    expect(summary.expenseByCategory.map((share) => share.shareBp)).toEqual([6666, 1666, 1666]);
  });

  it('shows a negative net when more is spent than earned, and zeros when empty', () => {
    expect(summarizeMonth([total('expense', 1, 'Rent', 10_000)]).netPaise).toBe(-10_000);
    expect(summarizeMonth([])).toMatchObject({
      incomePaise: 0,
      expensePaise: 0,
      netPaise: 0,
      expenseByCategory: [],
    });
  });

  it('computes basis points with integers, even for very large values', () => {
    expect(basisPoints(1, 3)).toBe(3333);
    expect(basisPoints(MAX_AMOUNT_PAISE * 900, MAX_AMOUNT_PAISE)).toBe(9_000_000);
    expect(basisPoints(5, 0)).toBe(0);
  });
});

describe('budgets', () => {
  it('is near the limit from exactly 80%, and over only above 100%', () => {
    expect(budgetStatus(10_000, 7_999)).toBe('within');
    expect(budgetStatus(10_000, 8_000)).toBe('near');
    expect(budgetStatus(10_000, 10_000)).toBe('near');
    expect(budgetStatus(10_000, 10_001)).toBe('over');
    // Thresholds stay exact for amounts that do not divide evenly.
    expect(budgetStatus(5, 4)).toBe('near');
    expect(budgetStatus(3, 2)).toBe('within');
    expect(budgetStatus(10_000, 0)).toBe('within');
  });

  it('does not cap the percentage, and reports how far over budget spending went', () => {
    expect(budgetProgress(10_000, 15_000)).toEqual({
      budgetPaise: 10_000,
      spentPaise: 15_000,
      remainingPaise: 0,
      overPaise: 5_000,
      usedBp: 15_000,
      status: 'over',
    });
    expect(budgetProgress(10_000, 2_550)).toMatchObject({
      remainingPaise: 7_450,
      overPaise: 0,
      usedBp: 2_550,
      status: 'within',
    });
  });

  const budget = (
    id: number,
    name: string,
    amountPaise: number,
    spentPaise: number,
  ): BudgetWithSpending => ({
    id,
    month: '2026-11',
    amountPaise,
    spentPaise,
    category: category(id, name),
  });

  it('totals only budgeted categories and reports unbudgeted spending separately', () => {
    const overview = budgetOverview({
      month: '2026-11',
      budgets: [
        budget(1, 'Food', 10_000, 4_000),
        budget(2, 'Travel', 5_000, 6_000),
        budget(3, 'Bills', 10_000, 9_000),
      ],
      // 19,000 is budgeted spending; 2,500 more was spent in categories without a budget.
      totalExpensePaise: 21_500,
    });

    expect(overview).toMatchObject({
      budgetedPaise: 25_000,
      budgetedSpentPaise: 19_000,
      unbudgetedSpentPaise: 2_500,
      overCount: 1,
      nearCount: 1,
    });
    expect(overview.total).toMatchObject({
      remainingPaise: 6_000,
      usedBp: 7_600,
      status: 'within',
    });
    // Over budget first, then near limit, then within.
    expect(overview.lines.map((line) => line.category.name)).toEqual(['Travel', 'Bills', 'Food']);
  });
});

describe('months', () => {
  it('finds month ranges, including leap years', () => {
    expect(monthRange('2026-11')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('moves across year boundaries and reads months from local days', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-11', -23)).toBe('2024-12');
    expect(monthOf('2026-11-30')).toBe('2026-11');
    expect(formatMonth('2026-11')).toBe('November 2026');
  });

  it('accepts only real "YYYY-MM" months', () => {
    expect(isYearMonth('2026-11')).toBe(true);
    for (const bad of ['2026-13', '2026-00', '2026-1', '26-11', '2026-11-01']) {
      expect(isYearMonth(bad)).toBe(false);
    }
    expect(parseMonthParam(['2026-05'])).toBe('2026-05');
    expect(parseMonthParam('nope')).toBeNull();
  });
});

describe('validation', () => {
  it('builds a transaction input, trimming text and storing blank notes as null', () => {
    const result = validateTransaction({
      ...emptyTransactionForm('expense', '2026-11-30'),
      amount: '125.50',
      title: '  Lunch   with team ',
      categoryId: 4,
      notes: '   ',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        type: 'expense',
        amountPaise: 12_550,
        title: 'Lunch with team',
        categoryId: 4,
        date: '2026-11-30',
        notes: null,
      },
    });
  });

  it('reports every invalid field, and finds the first one in form order', () => {
    const result = validateTransaction({
      ...emptyTransactionForm('income', '2026-02-30'),
      amount: '0',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toEqual(['amount', 'title', 'categoryId', 'date']);
    expect(result.errors.title).toBe('Describe the income, e.g. November salary.');
    expect(firstInvalidField(TRANSACTION_FIELDS, result.errors)).toBe('amount');
    expect(firstInvalidField(TRANSACTION_FIELDS, { categoryId: 'x', title: 'y' })).toBe('title');
  });

  it('normalizes category names and requires a budget category and amount', () => {
    expect(validateCategory({ name: '  Pet   care ', type: 'expense' })).toEqual({
      ok: true,
      value: { name: 'Pet care', type: 'expense' },
    });
    expect(validateCategory({ name: '   ', type: 'income' }).ok).toBe(false);
    expect(validateBudget({ categoryId: null, amount: '5000.555' }, '2026-11')).toEqual({
      ok: false,
      errors: {
        categoryId: 'Choose an expense category.',
        amount: 'Use a number with up to 2 decimals, like 125.50',
      },
    });
    expect(validateBudget({ categoryId: 3, amount: '5000' }, '2026-11')).toEqual({
      ok: true,
      value: { categoryId: 3, month: '2026-11', amountPaise: 500_000 },
    });
  });

  it('offers active categories of one type, plus the one an edited transaction already uses', () => {
    const all: Category[] = [
      { id: 1, name: 'Travel', type: 'expense', isArchived: false },
      { id: 2, name: 'Food', type: 'expense', isArchived: false },
      { id: 3, name: 'Old', type: 'expense', isArchived: true },
      { id: 4, name: 'Salary', type: 'income', isArchived: false },
    ];
    expect(selectableCategories(all, 'expense').map((c) => c.id)).toEqual([2, 1]);
    expect(selectableCategories(all, 'expense', 3).map((c) => c.id)).toEqual([2, 3, 1]);
    expect(selectableCategories(all, 'income').map((c) => c.id)).toEqual([4]);
  });
});

describe('history filters', () => {
  it('turns a month into a day range and ignores a category until a type is chosen', () => {
    expect(
      toTransactionFilters({
        ...NO_FILTERS,
        search: ' cab ',
        categoryId: 7,
        period: { kind: 'month', month: '2026-02' },
      }),
    ).toEqual({ search: 'cab', from: '2026-02-01', to: '2026-02-28' });
    expect(toTransactionFilters({ ...NO_FILTERS, type: 'expense', categoryId: 7 })).toEqual({
      type: 'expense',
      categoryId: 7,
    });
  });
});
