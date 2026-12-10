import { fireEvent, screen } from '@testing-library/react-native';

import { GroupBalancesScreen, GroupDetailsScreen } from '@/features/expense-sharing';

import { renderScreen } from '../../../helpers/screen';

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
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const RAHUL = makePerson({ id: 2, name: 'Rahul' });
const OLD = makePerson({ id: 3, name: 'Old', isArchived: true });

const OWING = {
  expenseCount: 2,
  settlementCount: 0,
  balances: [
    {
      person: SELF,
      paidPaise: 100000,
      owedPaise: 0,
      sentPaise: 0,
      receivedPaise: 0,
      netPaise: 100000,
    },
    {
      person: OLD,
      paidPaise: 0,
      owedPaise: 40000,
      sentPaise: 0,
      receivedPaise: 0,
      netPaise: -40000,
    },
    {
      person: RAHUL,
      paidPaise: 0,
      owedPaise: 60000,
      sentPaise: 0,
      receivedPaise: 0,
      netPaise: -60000,
    },
  ],
  suggestions: [
    { fromPersonId: 2, toPersonId: 1, amountPaise: 60000 },
    { fromPersonId: 3, toPersonId: 1, amountPaise: 40000 },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ members: [SELF, RAHUL, OLD] }));
});

describe('GroupBalancesScreen', () => {
  it("shows each person's paid, share and net, and who pays whom", async () => {
    mockRepos.expenses.balancesForGroup.mockResolvedValue(OWING);
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    expect(
      await screen.findByText('Based on 2 expenses. Balances update automatically.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Rahul pays You ₹600.00' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Old pays You ₹400.00')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('You: paid ₹1,000.00, share ₹0.00, You get back ₹1,000.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Rahul: paid ₹0.00, share ₹600.00, Owes ₹600.00'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Old, archived: paid ₹0.00, share ₹400.00, Owes ₹400.00'),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Suggestions only/)).toBeOnTheScreen();
  });

  it('shows a settled state when no payments are needed', async () => {
    mockRepos.expenses.balancesForGroup.mockResolvedValue({
      expenseCount: 1,
      settlementCount: 0,
      balances: [
        {
          person: SELF,
          paidPaise: 500,
          owedPaise: 500,
          sentPaise: 0,
          receivedPaise: 0,
          netPaise: 0,
        },
        {
          person: RAHUL,
          paidPaise: 500,
          owedPaise: 500,
          sentPaise: 0,
          receivedPaise: 0,
          netPaise: 0,
        },
      ],
      suggestions: [],
    });
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    expect(
      await screen.findByText('Everyone is settled up. No payments needed.'),
    ).toBeOnTheScreen();
    expect(screen.getAllByText('Settled up')).toHaveLength(2);
  });

  it('shows an empty state for a group without expenses', async () => {
    mockRepos.expenses.balancesForGroup.mockResolvedValue({
      expenseCount: 0,
      settlementCount: 0,
      balances: [],
      suggestions: [],
    });
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    expect(await screen.findByText('No balances yet')).toBeOnTheScreen();
  });

  it("marks an archived group's balances as read-only history", async () => {
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ isArchived: true }));
    mockRepos.expenses.balancesForGroup.mockResolvedValue(OWING);
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    expect(await screen.findByText(/final balances, shown read-only/)).toBeOnTheScreen();
  });

  it('shows an error with retry when balances fail to load', async () => {
    mockRepos.expenses.balancesForGroup.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    expect(await screen.findByText('Balances could not be loaded.')).toBeOnTheScreen();
  });
});

describe('Group details balance entry', () => {
  it('summarises your position and opens the balances screen', async () => {
    mockRepos.expenses.listForGroup.mockResolvedValue([
      {
        id: 1,
        description: 'Dinner',
        amountPaise: 100000,
        date: '2026-03-02',
        payers: [{ id: 1, name: 'Asha', isSelf: true }],
      },
    ]);
    mockRepos.expenses.balancesForGroup.mockResolvedValue(OWING);
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    const entry = await screen.findByRole('button', { name: 'Balances and suggested payments' });
    expect(await screen.findByText('You get back ₹1,000.00')).toBeOnTheScreen();
    await fireEvent.press(entry);
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/groups/10/balances');
  });
});
