/**
 * Expense Tracker screens with the repositories replaced (no SQLite in jsdom) and the router
 * mocked. Components, validation and domain calculations run for real. Repository behaviour
 * against real SQLite is covered by tests/integration/expenseTracker.test.ts.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type { BudgetsRepository } from '@/features/expense-tracker/data/budgets.repository';
import type { CategoriesRepository } from '@/features/expense-tracker/data/categories.repository';
import type { TransactionsRepository } from '@/features/expense-tracker/data/transactions.repository';
import { TrackerError } from '@/features/expense-tracker/domain/errors';
import type { CategoryWithUsage } from '@/features/expense-tracker/domain/models/category';
import type {
  TransactionDetails,
  TransactionSummary,
} from '@/features/expense-tracker/domain/models/transaction';
import { currentMonth, formatMonth } from '@/features/expense-tracker/domain/months';
import {
  AddBudgetScreen,
  AddCategoryScreen,
  AddTransactionScreen,
  BudgetsScreen,
  EditTransactionScreen,
  TrackerDashboardScreen,
  TransactionDetailsScreen,
  TransactionHistoryScreen,
} from '@/features/expense-tracker';
import { toIsoDate } from '@/shared/dates';
import { notify } from '@/shared/feedback';

import { renderScreen } from '../../../helpers/screen';

type Mocked<T> = { [K in keyof T]: jest.Mock };
const mockRepos: {
  categories: Mocked<CategoriesRepository>;
  transactions: Mocked<TransactionsRepository>;
  budgets: Mocked<BudgetsRepository>;
} = {
  categories: {
    list: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    setArchived: jest.fn(),
    remove: jest.fn(),
  },
  transactions: {
    list: jest.fn(),
    findById: jest.fn(),
    monthTotals: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
  budgets: {
    forMonth: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    updateAmount: jest.fn(),
    remove: jest.fn(),
  },
};
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };

jest.mock('@/features/expense-tracker/data/useTrackerRepositories', () => ({
  useTrackerRepositories: () => mockRepos,
}));
jest.mock('@/shared/feedback', () => ({
  ...jest.requireActual<typeof import('@/shared/feedback')>('@/shared/feedback'),
  notify: jest.fn(),
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const month = currentMonth();
const today = toIsoDate(new Date());

const cat = (
  id: number,
  name: string,
  type: 'income' | 'expense',
  extra: Partial<CategoryWithUsage> = {},
): CategoryWithUsage => ({
  id,
  name,
  type,
  isArchived: false,
  transactionCount: 0,
  budgetCount: 0,
  ...extra,
});
const CATEGORIES = [
  cat(1, 'Food & Dining', 'expense'),
  cat(2, 'Rent', 'expense'),
  cat(3, 'Old hobby', 'expense', { isArchived: true }),
  cat(10, 'Salary', 'income'),
];
const summary = (
  id: number,
  title: string,
  type: 'income' | 'expense',
  amountPaise: number,
  categoryName = 'Food & Dining',
): TransactionSummary => ({
  id,
  type,
  amountPaise,
  title,
  date: today,
  category: { id: 1, name: categoryName, isArchived: false },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRepos.categories.list.mockResolvedValue(CATEGORIES);
  mockRepos.transactions.monthTotals.mockResolvedValue([]);
  mockRepos.transactions.list.mockResolvedValue({ items: [], hasMore: false });
  mockRepos.budgets.forMonth.mockResolvedValue({ month, budgets: [], totalExpensePaise: 0 });
});

describe('TrackerDashboardScreen', () => {
  it('is useful with no transactions: zero totals, no fake data, and next steps', async () => {
    await renderScreen(<TrackerDashboardScreen />);

    expect(await screen.findByLabelText('Net balance: ₹0.00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Income: ₹0.00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses: ₹0.00')).toBeOnTheScreen();
    expect(screen.getByText(new RegExp(`No budgets for ${formatMonth(month)}`))).toBeOnTheScreen();
    expect(screen.queryByText('Spending by category')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add your first expense' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/tracker/transactions/new?type=expense');
    await fireEvent.press(screen.getByRole('button', { name: 'Add income' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/tracker/transactions/new?type=income');
    await fireEvent.press(screen.getByRole('button', { name: 'Set a budget' }));
    expect(mockRouter.push).toHaveBeenCalledWith(`/tracker/budgets/new?month=${month}`);
  });

  it('shows the month’s totals, budgets, top spending and recent transactions', async () => {
    mockRepos.transactions.monthTotals.mockResolvedValue([
      {
        type: 'income',
        category: { id: 10, name: 'Salary', isArchived: false },
        totalPaise: 5_000_000,
        count: 1,
      },
      {
        type: 'expense',
        category: { id: 1, name: 'Food & Dining', isArchived: false },
        totalPaise: 900_000,
        count: 3,
      },
      {
        type: 'expense',
        category: { id: 2, name: 'Rent', isArchived: false },
        totalPaise: 2_500_000,
        count: 1,
      },
    ]);
    mockRepos.transactions.list.mockResolvedValue({
      items: [
        summary(7, 'Groceries run', 'expense', 12_550),
        summary(6, 'Salary', 'income', 5_000_000, 'Salary'),
      ],
      hasMore: false,
    });
    mockRepos.budgets.forMonth.mockResolvedValue({
      month,
      budgets: [
        {
          id: 1,
          month,
          amountPaise: 1_000_000,
          spentPaise: 900_000,
          category: { id: 1, name: 'Food & Dining', isArchived: false },
        },
      ],
      totalExpensePaise: 3_400_000,
    });

    await renderScreen(<TrackerDashboardScreen />);

    expect(await screen.findByLabelText('Net balance: ₹16,000.00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses: ₹34,000.00')).toBeOnTheScreen();
    expect(screen.getByText('₹9,000.00 of ₹10,000.00')).toBeOnTheScreen();
    expect(screen.getByText('1 near limit')).toBeOnTheScreen();
    expect(
      screen.getByText('₹25,000.00 spent in categories without a budget is not included above.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Rent: ₹25,000.00, 73% of expenses')).toBeOnTheScreen();
    expect(screen.getByText('−₹125.50')).toBeOnTheScreen();
    expect(screen.getByText('+₹50,000.00')).toBeOnTheScreen();
    expect(mockRepos.transactions.list).toHaveBeenCalledWith(
      expect.objectContaining({ from: `${month}-01` }),
      5,
    );
  });

  it('moves between months and shows a load error with retry', async () => {
    await renderScreen(<TrackerDashboardScreen />);
    await screen.findByLabelText('Net balance: ₹0.00');

    await fireEvent.press(screen.getByRole('button', { name: /^Previous month/ }));
    await waitFor(() =>
      expect(mockRepos.budgets.forMonth).toHaveBeenLastCalledWith(expect.not.stringMatching(month)),
    );
    expect(screen.getByRole('button', { name: 'Back to this month' })).toBeOnTheScreen();

    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockRepos.transactions.monthTotals.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to this month' }));
    expect(await screen.findByText('This month could not be loaded.')).toBeOnTheScreen();
    expect(screen.queryByText('SQLITE_BUSY')).not.toBeOnTheScreen();
  });
});

describe('AddTransactionScreen', () => {
  it('validates, offers only active categories of the type, and saves integer paise', async () => {
    mockRepos.transactions.create.mockResolvedValue({ id: 9 });
    await renderScreen(<AddTransactionScreen type="expense" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Save' }));
    expect(screen.getByText('Enter an amount.')).toBeOnTheScreen();
    expect(screen.getByText('Describe the expense, e.g. Lunch with team.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    expect(mockRepos.transactions.create).not.toHaveBeenCalled();

    // Archived and income categories are not offered for a new expense.
    expect(screen.queryByRole('radio', { name: 'Old hobby (archived)' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Salary' })).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '125.505');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Use a number with up to 2 decimals, like 125.50')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '125.50');
    expect(screen.getByText('₹125.50')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Description'), '  Team lunch ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Food & Dining' }));
    expect(screen.getByRole('radio', { name: 'Food & Dining' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(mockRepos.transactions.create).toHaveBeenCalledWith({
      type: 'expense',
      amountPaise: 12_550,
      title: 'Team lunch',
      categoryId: 1,
      date: today,
      notes: null,
    });
    expect(notify).toHaveBeenCalledWith('Expense added');
    expect(mockRouter.replace).toHaveBeenCalledWith('/tracker/transactions/9');
  });

  it('switching to income offers income categories and clears the chosen one', async () => {
    mockRepos.transactions.create.mockResolvedValue({ id: 3 });
    await renderScreen(<AddTransactionScreen type="expense" />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Rent' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));

    expect(screen.queryByRole('radio', { name: 'Rent' })).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '0.01');
    await fireEvent.changeText(screen.getByLabelText('Description'), 'Interest');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Salary' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(mockRepos.transactions.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', amountPaise: 1, categoryId: 10 }),
    );
    expect(notify).toHaveBeenCalledWith('Income added');
  });

  it('shows category problems from the repository next to the category field', async () => {
    mockRepos.transactions.create.mockRejectedValue(new TrackerError('category-archived'));
    await renderScreen(<AddTransactionScreen type="expense" />);
    await fireEvent.changeText(await screen.findByLabelText('Amount (₹)'), '10');
    await fireEvent.changeText(screen.getByLabelText('Description'), 'Thing');
    await fireEvent.press(screen.getByRole('radio', { name: 'Rent' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        'That category is archived. Choose an active one, or restore it first.',
      ),
    ).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

const details: TransactionDetails = {
  ...summary(5, 'Old lunch', 'expense', 50_000, 'Old hobby'),
  category: { id: 3, name: 'Old hobby', isArchived: true },
  date: '2026-11-03',
  notes: 'With Priya',
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

describe('Transaction details and editing', () => {
  it('edits every field, keeping an archived category the transaction already uses', async () => {
    mockRepos.transactions.findById.mockResolvedValue(details);
    mockRepos.transactions.update.mockResolvedValue(details);
    await renderScreen(<EditTransactionScreen transactionId={5} />);

    expect(await screen.findByDisplayValue('500')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Old hobby (archived)' })).toBeChecked();
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '600.75');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(mockRepos.transactions.update).toHaveBeenCalledWith(5, {
      type: 'expense',
      amountPaise: 60_075,
      title: 'Old lunch',
      categoryId: 3,
      date: '2026-11-03',
      notes: 'With Priya',
    });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('shows the details and deletes only after confirmation', async () => {
    mockRepos.transactions.findById.mockResolvedValue(details);
    mockRepos.transactions.remove.mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<TransactionDetailsScreen transactionId={5} />);

    expect(await screen.findByText('−₹500.00')).toBeOnTheScreen();
    expect(screen.getByLabelText('Category: Old hobby')).toBeOnTheScreen();
    expect(screen.getByText('Archived')).toBeOnTheScreen();
    expect(screen.getByLabelText('Notes: With Priya')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }));
    expect(mockRepos.transactions.remove).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons[1]!.onPress!());
    expect(mockRepos.transactions.remove).toHaveBeenCalledWith(5);
    expect(notify).toHaveBeenCalledWith('Expense deleted');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('shows not found for a missing transaction', async () => {
    mockRepos.transactions.findById.mockResolvedValue(null);
    await renderScreen(<TransactionDetailsScreen transactionId={404} />);
    expect(await screen.findByText('Transaction not found')).toBeOnTheScreen();
  });
});

describe('TransactionHistoryScreen', () => {
  it('searches and filters, and distinguishes no data from no matches', async () => {
    await renderScreen(<TransactionHistoryScreen />);
    expect(await screen.findByText('No transactions yet')).toBeOnTheScreen();
    expect(mockRepos.transactions.list).toHaveBeenLastCalledWith({}, 50);

    await fireEvent.changeText(screen.getByLabelText('Search transactions by description'), 'cab');
    expect(await screen.findByText('No matching transactions')).toBeOnTheScreen();
    expect(mockRepos.transactions.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'cab' }),
      50,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Expenses' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Rent' }));
    expect(screen.getByRole('radio', { name: 'Old hobby (archived)' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Month' }));
    await waitFor(() =>
      expect(mockRepos.transactions.list).toHaveBeenLastCalledWith(
        {
          search: 'cab',
          type: 'expense',
          categoryId: 2,
          from: `${month}-01`,
          to: expect.any(String),
        },
        50,
      ),
    );
    expect(screen.getByRole('button', { name: 'Filters (3)' })).toBeOnTheScreen();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
    await waitFor(() => expect(mockRepos.transactions.list).toHaveBeenLastCalledWith({}, 50));
  });

  it('starts from the filters it was opened with and lists rows', async () => {
    mockRepos.transactions.list.mockResolvedValue({
      items: [summary(1, 'Cab home', 'expense', 34_000)],
      hasMore: false,
    });
    await renderScreen(
      <TransactionHistoryScreen
        initialMonth="2026-02"
        initialType="expense"
        initialCategoryId={1}
      />,
    );

    expect(await screen.findByText('Cab home')).toBeOnTheScreen();
    expect(mockRepos.transactions.list).toHaveBeenCalledWith(
      { type: 'expense', categoryId: 1, from: '2026-02-01', to: '2026-02-28' },
      50,
    );
    await fireEvent.press(screen.getByRole('button', { name: /^Cab home/ }));
    expect(mockRouter.push).toHaveBeenCalledWith('/tracker/transactions/1');
  });
});

describe('Categories', () => {
  it('reports a duplicate name on the name field', async () => {
    mockRepos.categories.create.mockRejectedValue(new TrackerError('duplicate-name'));
    await renderScreen(<AddCategoryScreen type="income" />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'salary');
    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }));

    expect(mockRepos.categories.create).toHaveBeenCalledWith({ name: 'salary', type: 'income' });
    expect(
      await screen.findByText(
        'A category with this name already exists for this type. If it is archived, restore it instead.',
      ),
    ).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('Budgets', () => {
  it('shows an empty state for a month without budgets', async () => {
    await renderScreen(<BudgetsScreen initialMonth="2026-11" />);
    expect(await screen.findByText('No budgets for November 2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Set a budget' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/tracker/budgets/new?month=2026-11');
  });

  it('shows over-budget amounts uncapped and excludes unbudgeted spending', async () => {
    mockRepos.budgets.forMonth.mockResolvedValue({
      month: '2026-11',
      budgets: [
        {
          id: 1,
          month: '2026-11',
          amountPaise: 100_000,
          spentPaise: 150_000,
          category: { id: 1, name: 'Food & Dining', isArchived: false },
        },
        {
          id: 2,
          month: '2026-11',
          amountPaise: 200_000,
          spentPaise: 20_000,
          category: { id: 2, name: 'Rent', isArchived: false },
        },
      ],
      totalExpensePaise: 200_000,
    });
    await renderScreen(<BudgetsScreen initialMonth="2026-11" />);

    expect(await screen.findByText('150%')).toBeOnTheScreen();
    expect(screen.getByText('₹500.00 over budget')).toBeOnTheScreen();
    expect(screen.getByText('Over budget')).toBeOnTheScreen();
    expect(screen.getByText('Within budget')).toBeOnTheScreen();
    expect(screen.getByText('₹1,800.00 left')).toBeOnTheScreen();
    expect(
      screen.getByText('₹300.00 spent in categories without a budget is not included above.'),
    ).toBeOnTheScreen();
  });

  it('creates a budget only for active expense categories without one this month', async () => {
    mockRepos.budgets.forMonth.mockResolvedValue({
      month: '2026-11',
      budgets: [
        {
          id: 1,
          month: '2026-11',
          amountPaise: 1,
          spentPaise: 0,
          category: { id: 2, name: 'Rent', isArchived: false },
        },
      ],
      totalExpensePaise: 0,
    });
    mockRepos.budgets.create.mockResolvedValue({ id: 5 });
    await renderScreen(<AddBudgetScreen month="2026-11" />);

    expect(await screen.findByRole('radio', { name: 'Food & Dining' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Rent' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Old hobby (archived)' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Salary' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Food & Dining' }));
    await fireEvent.changeText(screen.getByLabelText('Monthly limit (₹)'), '5000.50');
    await fireEvent.press(screen.getByRole('button', { name: 'Set budget' }));
    expect(mockRepos.budgets.create).toHaveBeenCalledWith({
      categoryId: 1,
      month: '2026-11',
      amountPaise: 500_050,
    });
    expect(notify).toHaveBeenCalledWith('Budget set');
  });
});
