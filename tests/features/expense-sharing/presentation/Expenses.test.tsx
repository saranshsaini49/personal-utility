import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import {
  AddExpenseScreen,
  EditExpenseScreen,
  ExpenseDetailsScreen,
  GroupDetailsScreen,
} from '@/features/expense-sharing';
import { SharingError } from '@/features/expense-sharing/domain/errors';
import type { ExpenseDetails } from '@/features/expense-sharing/domain/models/expense';
import { notify } from '@/shared/feedback';

import { doubleTap, renderScreen } from '../../../helpers/screen';

import {
  createMockRepositories,
  createMockRouter,
  makeGroupDetails,
  makePerson,
  SELF,
} from './helpers';

const mockRepos = createMockRepositories();
const mockRouter = createMockRouter();

jest.mock('@/features/expense-sharing/data/useSharingRepositories', () => ({
  useSharingRepositories: () => mockRepos,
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

const RAHUL = makePerson({ id: 2, name: 'Rahul' });
const MEERA = makePerson({ id: 3, name: 'Meera' });
const GROUP = makeGroupDetails({ members: [SELF, RAHUL, MEERA] });

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const tick = (name: string) => fireEvent.press(screen.getAllByRole('checkbox', { name })[0]!);
/** The participant (second) list's checkbox; the first list is "Paid by". */
const tickParticipant = (name: string) =>
  fireEvent.press(screen.getAllByRole('checkbox', { name })[1]!);

function makeExpense(overrides: Partial<ExpenseDetails> = {}): ExpenseDetails {
  return {
    id: 50,
    groupId: 10,
    description: 'Dinner',
    amountPaise: 90000,
    date: '2026-03-02',
    notes: 'Beach shack',
    splitMethod: 'percent',
    createdAt: new Date(0),
    updatedAt: new Date(0),
    group: { id: 10, name: 'Goa trip', isArchived: false },
    payers: [
      { person: SELF, amountPaise: 60000 },
      { person: RAHUL, amountPaise: 30000 },
    ],
    participants: [
      { person: SELF, amountPaise: 45000, splitValue: 5000 },
      { person: RAHUL, amountPaise: 45000, splitValue: 5000 },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockRepos.groups.findDetails.mockResolvedValue(GROUP);
  mockRepos.expenses.listForGroup.mockResolvedValue([]);
  mockRepos.expenses.findDetails.mockResolvedValue(null);
});

describe('group expense list', () => {
  it('lists expenses newest first with amount, payers and date, and opens one', async () => {
    mockRepos.expenses.listForGroup.mockResolvedValue([
      {
        id: 51,
        description: 'Taxi',
        amountPaise: 50000,
        date: '2026-03-03',
        payers: [{ id: 2, name: 'Rahul', isSelf: false }],
      },
      {
        id: 50,
        description: 'Dinner',
        amountPaise: 90000,
        date: '2026-03-02',
        payers: [
          { id: 1, name: 'Asha', isSelf: true },
          { id: 2, name: 'Rahul', isSelf: false },
        ],
      },
    ]);
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    expect(await screen.findByText('2 expenses · ₹1,400.00 in total')).toBeOnTheScreen();
    expect(screen.getByLabelText('Taxi, ₹500.00, Paid by Rahul, 3 Mar 2026')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByLabelText('Dinner, ₹900.00, Paid by you and Rahul, 2 Mar 2026'),
    );
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/expenses/50');
  });

  it('shows an error with retry when expenses fail to load', async () => {
    mockRepos.expenses.listForGroup.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    expect(await screen.findByText('Expenses could not be loaded.')).toBeOnTheScreen();
    mockRepos.expenses.listForGroup.mockResolvedValue([]);
    await press('Try again');
    expect(await screen.findByText(/No expenses yet/)).toBeOnTheScreen();
  });
});

describe('AddExpenseScreen', () => {
  async function fillBasics(amount = '900') {
    await fireEvent.changeText(await screen.findByLabelText('Description'), 'Dinner');
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), amount);
  }

  it('defaults to you paying and everyone sharing equally, and saves balanced paise', async () => {
    mockRepos.expenses.create.mockResolvedValue({ id: 77 });
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('1000');

    expect(screen.getByText('Paid ₹1,000.00')).toBeOnTheScreen();
    expect(screen.getByText('₹333.34')).toBeOnTheScreen();
    expect(screen.getAllByText('₹333.33')).toHaveLength(2);

    await press('Save expense');

    expect(mockRepos.expenses.create).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        description: 'Dinner',
        amountPaise: 100000,
        splitMethod: 'equal',
        payers: [{ personId: 1, amountPaise: 100000 }],
        participants: [
          { personId: 1, amountPaise: 33334, splitValue: null },
          { personId: 2, amountPaise: 33333, splitValue: null },
          { personId: 3, amountPaise: 33333, splitValue: null },
        ],
      }),
    );
    expect(notify).toHaveBeenCalledWith('Expense added');
    expect(mockRouter.replace).toHaveBeenCalledWith('/sharing/expenses/77');
  });

  it('shows live uncovered and overpaid feedback for multiple payers', async () => {
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('900');
    await tick('Rahul');

    await fireEvent.changeText(screen.getByLabelText('Amount you paid'), '600');
    await fireEvent.changeText(screen.getByLabelText('Amount Rahul paid'), '200');
    expect(screen.getByText('₹100.00 still to cover.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Amount Rahul paid'), '400');
    expect(screen.getByText('₹100.00 too much.')).toBeOnTheScreen();

    await press('Save expense');
    expect(screen.getByText(/Contributions must add up to ₹900.00/)).toBeOnTheScreen();
    expect(mockRepos.expenses.create).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Amount Rahul paid'), '300');
    expect(screen.getByText('Payments add up to ₹900.00.')).toBeOnTheScreen();
  });

  it('exact split: tracks what is assigned and blocks a mismatch', async () => {
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('900');
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact' }));
    await tickParticipant('Meera');

    await fireEvent.changeText(screen.getByLabelText('Amount you owe'), '500');
    await fireEvent.changeText(screen.getByLabelText('Amount Rahul owes'), '300');
    expect(screen.getByText('₹800.00 of ₹900.00 assigned · ₹100.00 left.')).toBeOnTheScreen();

    await press('Save expense');
    expect(
      screen.getByText('Amounts must add up to ₹900.00: ₹100.00 still to assign.'),
    ).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Amount Rahul owes'), '400');
    expect(screen.getByText('All ₹900.00 assigned.')).toBeOnTheScreen();
  });

  it('percent split: tracks progress to 100% and saves basis points', async () => {
    mockRepos.expenses.create.mockResolvedValue({ id: 78 });
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('101');
    await fireEvent.press(screen.getByRole('tab', { name: '%' }));
    await tickParticipant('Meera');

    await fireEvent.changeText(screen.getByLabelText('Percentage for you'), '12.5');
    expect(screen.getByText('12.5% of 100% assigned · 87.5% left.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Percentage for Rahul'), '87.5');
    expect(screen.getByText('Percentages add up to 100%.')).toBeOnTheScreen();
    expect(screen.getByText('₹12.63')).toBeOnTheScreen();
    expect(screen.getByText('₹88.37')).toBeOnTheScreen();

    await press('Save expense');
    expect(mockRepos.expenses.create.mock.calls[0]![1].participants).toEqual([
      { personId: 1, amountPaise: 1263, splitValue: 1250 },
      { personId: 2, amountPaise: 8837, splitValue: 8750 },
    ]);
  });

  it("shares split: shows each person's computed amount and flags invalid shares", async () => {
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('10');
    await fireEvent.press(screen.getByRole('tab', { name: 'Shares' }));

    await fireEvent.changeText(screen.getByLabelText('Shares for you'), '2');
    await fireEvent.changeText(screen.getByLabelText('Shares for Rahul'), '1');
    await fireEvent.changeText(screen.getByLabelText('Shares for Meera'), '4');
    expect(screen.getByText('₹2.86')).toBeOnTheScreen();
    expect(screen.getByText('₹1.43')).toBeOnTheScreen();
    expect(screen.getByText('₹5.71')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Shares for Meera'), '1.5');
    await press('Save expense');
    expect(screen.getByText('Enter a whole number, like 1 or 2')).toBeOnTheScreen();
  });

  it('clears per-person values when the split method changes, so 1 share never becomes 1%', async () => {
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics('900');
    await fireEvent.press(screen.getByRole('tab', { name: 'Shares' }));
    await fireEvent.changeText(screen.getByLabelText('Shares for Rahul'), '1');

    await fireEvent.press(screen.getByRole('tab', { name: '%' }));
    expect(screen.getByLabelText('Percentage for Rahul')).toHaveDisplayValue('');
    await fireEvent.changeText(screen.getByLabelText('Percentage for you'), '50');
    await fireEvent.changeText(screen.getByLabelText('Percentage for Meera'), '25');
    expect(screen.getByText('75% of 100% assigned · 25% left.')).toBeOnTheScreen();
  });

  it('validates required fields and the amount', async () => {
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await screen.findByLabelText('Description');

    await press('Save expense');
    expect(screen.getByText('Describe the expense, e.g. Dinner.')).toBeOnTheScreen();
    expect(screen.getByText('Enter the total amount.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '10.555');
    await press('Save expense');
    expect(screen.getByText('Use a number with up to 2 decimals, like 1250.50')).toBeOnTheScreen();
  });

  it('does not offer archived members as new payers or participants', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(
      makeGroupDetails({
        members: [SELF, RAHUL, makePerson({ id: 4, name: 'Old', isArchived: true })],
      }),
    );
    await renderScreen(<AddExpenseScreen groupId={10} />);

    const rows = await screen.findAllByRole('checkbox', { name: 'Old, Archived' });
    expect(rows).toHaveLength(2);
    rows.forEach((row) => {
      expect(row).toBeDisabled();
      expect(row).not.toBeChecked();
    });
  });

  it('keeps the form and explains a rejected save; saves once on a double tap', async () => {
    mockRepos.expenses.create.mockRejectedValueOnce(new SharingError('member-has-expenses'));
    await renderScreen(<AddExpenseScreen groupId={10} />);
    await fillBasics();

    await press('Save expense');
    expect(await screen.findByText(/is on an expense or payment in this group/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Description')).toHaveDisplayValue('Dinner');

    mockRepos.expenses.create.mockResolvedValue({ id: 79 });
    mockRepos.expenses.create.mockClear();
    await doubleTap(screen.getByRole('button', { name: 'Save expense' }));
    expect(mockRepos.expenses.create).toHaveBeenCalledTimes(1);
  });

  it('refuses to add expenses to an archived group', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ isArchived: true }));
    await renderScreen(<AddExpenseScreen groupId={10} />);

    expect(await screen.findByText('This group is archived')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save expense' })).not.toBeOnTheScreen();
  });
});

describe('EditExpenseScreen', () => {
  it('pre-fills exactly what was entered and saves changes', async () => {
    mockRepos.expenses.findDetails.mockResolvedValue(makeExpense());
    mockRepos.expenses.update.mockResolvedValue({ id: 50 });
    await renderScreen(<EditExpenseScreen expenseId={50} />);

    expect(await screen.findByDisplayValue('Dinner')).toBeOnTheScreen();
    expect(screen.getByLabelText('Amount (₹)')).toHaveDisplayValue('900');
    expect(screen.getByLabelText('Amount you paid')).toHaveDisplayValue('600');
    expect(screen.getByLabelText('Percentage for Rahul')).toHaveDisplayValue('50');
    expect(screen.getByRole('tab', { name: '%' })).toBeSelected();

    await fireEvent.changeText(screen.getByLabelText('Description'), 'Dinner and drinks');
    await press('Save changes');

    expect(mockRepos.expenses.update).toHaveBeenCalledWith(
      50,
      expect.objectContaining({
        description: 'Dinner and drinks',
        amountPaise: 90000,
        payers: [
          { personId: 1, amountPaise: 60000 },
          { personId: 2, amountPaise: 30000 },
        ],
      }),
    );
    expect(notify).toHaveBeenCalledWith('Expense saved');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('keeps an archived person who is already on the expense selectable', async () => {
    const old = makePerson({ id: 4, name: 'Old', isArchived: true });
    mockRepos.groups.findDetails.mockResolvedValue(
      makeGroupDetails({ members: [SELF, RAHUL, old] }),
    );
    mockRepos.expenses.findDetails.mockResolvedValue(
      makeExpense({
        splitMethod: 'equal',
        payers: [{ person: SELF, amountPaise: 90000 }],
        participants: [
          { person: SELF, amountPaise: 45000, splitValue: null },
          { person: old, amountPaise: 45000, splitValue: null },
        ],
      }),
    );
    await renderScreen(<EditExpenseScreen expenseId={50} />);

    const [, participantRow] = await screen.findAllByRole('checkbox', { name: 'Old' });
    expect(participantRow).toBeChecked();
    expect(participantRow).not.toBeDisabled();
  });
});

describe('ExpenseDetailsScreen', () => {
  it('shows payers, split method, allocations with entered values, and notes', async () => {
    mockRepos.expenses.findDetails.mockResolvedValue(makeExpense());
    await renderScreen(<ExpenseDetailsScreen expenseId={50} />);

    expect(await screen.findByText('₹900.00')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Dinner' })).toBeOnTheScreen();
    expect(screen.getByText('2 Mar 2026 · Goa trip')).toBeOnTheScreen();
    expect(screen.getByText('₹600.00')).toBeOnTheScreen();
    expect(screen.getByText('₹300.00')).toBeOnTheScreen();
    expect(screen.getByText('Percentages between 2 people')).toBeOnTheScreen();
    expect(screen.getAllByText('₹450.00')).toHaveLength(2);
    expect(screen.getByLabelText('Rahul, 50%')).toBeOnTheScreen();
    expect(screen.getByText('Beach shack')).toBeOnTheScreen();

    await press('Edit expense');
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/expenses/50/edit');
  });

  it('deletes only after confirmation, then goes back', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRepos.expenses.findDetails.mockResolvedValue(makeExpense());
    mockRepos.expenses.remove.mockResolvedValue(undefined);
    await renderScreen(<ExpenseDetailsScreen expenseId={50} />);

    await press('Delete expense');
    expect(mockRepos.expenses.remove).not.toHaveBeenCalled();
    const [title, message, buttons] = alert.mock.calls[0]!;
    expect(title).toBe('Delete this expense?');
    expect(message).toContain('₹900.00');
    await act(async () => {
      (buttons as AlertButton[])[1]!.onPress!();
    });

    expect(mockRepos.expenses.remove).toHaveBeenCalledWith(50);
    expect(notify).toHaveBeenCalledWith('Expense deleted');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('is read-only in an archived group', async () => {
    mockRepos.expenses.findDetails.mockResolvedValue(
      makeExpense({ group: { id: 10, name: 'Goa trip', isArchived: true } }),
    );
    await renderScreen(<ExpenseDetailsScreen expenseId={50} />);

    expect(await screen.findByText(/its expenses are read-only/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit expense' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete expense' })).not.toBeOnTheScreen();
  });

  it('shows "Expense not found" for an unknown id', async () => {
    await renderScreen(<ExpenseDetailsScreen expenseId={999} />);

    expect(await screen.findByText('Expense not found')).toBeOnTheScreen();
  });
});
