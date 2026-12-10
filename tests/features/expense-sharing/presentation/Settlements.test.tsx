import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import {
  GroupBalancesScreen,
  GroupDetailsScreen,
  RecordSettlementScreen,
  SettlementDetailsScreen,
} from '@/features/expense-sharing';
import { notify } from '@/shared/feedback';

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
const row = (person: typeof SELF, netPaise: number) => ({
  person,
  paidPaise: 0,
  owedPaise: 0,
  sentPaise: 0,
  receivedPaise: 0,
  netPaise,
});
const BALANCES = {
  expenseCount: 1,
  settlementCount: 0,
  balances: [row(SELF, 100000), row(MEERA, -40000), row(RAHUL, -60000)],
  suggestions: [
    { fromPersonId: 2, toPersonId: 1, amountPaise: 60000 },
    { fromPersonId: 3, toPersonId: 1, amountPaise: 40000 },
  ],
};

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const pick = (group: 'Paid by' | 'Paid to', name: string) => {
  const radios = screen.getAllByRole('radio', { name });
  return fireEvent.press(group === 'Paid by' ? radios[0]! : radios[1]!);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRepos.groups.findDetails.mockResolvedValue(
    makeGroupDetails({ members: [SELF, RAHUL, MEERA] }),
  );
  mockRepos.expenses.balancesForGroup.mockResolvedValue(BALANCES);
  mockRepos.settlements.listForGroup.mockResolvedValue([]);
});

describe('RecordSettlementScreen', () => {
  it('previews a partial payment, confirms, then records integer paise', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRepos.settlements.create.mockResolvedValue({ id: 5 });
    await renderScreen(<RecordSettlementScreen groupId={10} />);

    await pick('Paid by', 'Rahul');
    await pick('Paid to', 'You');
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '250.50');
    expect(screen.getByText('Rahul: Owes ₹600.00 → Owes ₹349.50')).toBeOnTheScreen();
    expect(
      screen.getByText('You: You get back ₹1,000.00 → You get back ₹749.50'),
    ).toBeOnTheScreen();

    await press('Record payment');
    expect(mockRepos.settlements.create).not.toHaveBeenCalled();
    const [title, message, buttons] = alert.mock.calls[0]!;
    expect(title).toBe('Record this payment?');
    expect(message).toContain('Rahul paid You ₹250.50');
    await act(async () => {
      (buttons as AlertButton[])[1]!.onPress!();
    });

    expect(mockRepos.settlements.create).toHaveBeenCalledWith(10, {
      fromPersonId: 2,
      toPersonId: 1,
      amountPaise: 25050,
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      notes: null,
    });
    expect(notify).toHaveBeenCalledWith('Payment recorded');
  });

  it('explains an overpayment instead of rejecting it', async () => {
    await renderScreen(<RecordSettlementScreen groupId={10} />);
    await pick('Paid by', 'Rahul');
    await pick('Paid to', 'You');
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '1100');

    expect(
      screen.getByText(/more than Rahul owes. The extra ₹500.00 becomes a credit/),
    ).toBeOnTheScreen();
    expect(screen.getByText(/more than You are owed. You will then owe ₹100.00/)).toBeOnTheScreen();
  });

  it('prefills a suggestion and confirms it settles exactly', async () => {
    await renderScreen(
      <RecordSettlementScreen
        groupId={10}
        prefill={{ fromPersonId: 3, toPersonId: 1, amountPaise: 40000 }}
      />,
    );

    expect(await screen.findByLabelText('Amount (₹)')).toHaveDisplayValue('400');
    expect(screen.getAllByRole('radio', { name: 'Meera' })[0]).toBeChecked();
    expect(screen.getByText('Meera: Owes ₹400.00 → Settled up')).toBeOnTheScreen();
  });

  it('prevents choosing the same person on both sides', async () => {
    await renderScreen(<RecordSettlementScreen groupId={10} />);
    await pick('Paid by', 'Rahul');

    expect(
      screen.getAllByRole('radio', { name: 'Rahul, Already chosen on the other side' })[0],
    ).toBeDisabled();
    await press('Record payment');
    expect(screen.getByText('Choose who received the money.')).toBeOnTheScreen();
  });
});

describe('balances and history entry points', () => {
  it('opens a prefilled payment from a suggestion, or a blank one', async () => {
    await renderScreen(<GroupBalancesScreen groupId={10} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Rahul pays You ₹600.00' }));
    expect(mockRouter.push).toHaveBeenCalledWith(
      '/sharing/groups/10/settlements/new?from=2&to=1&amount=60000',
    );
    await press('Record a payment');
    expect(mockRouter.push).toHaveBeenLastCalledWith('/sharing/groups/10/settlements/new');
  });

  it('lists recorded payments newest first in group details', async () => {
    mockRepos.settlements.listForGroup.mockResolvedValue([
      { id: 8, from: MEERA, to: SELF, amountPaise: 40000, date: '2026-03-05', notes: 'UPI' },
      { id: 7, from: RAHUL, to: SELF, amountPaise: 10000, date: '2026-03-02', notes: null },
    ]);
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    expect(await screen.findByText('2 recorded payments')).toBeOnTheScreen();
    const rows = screen.getAllByRole('button', { name: /paid You/ });
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      'Meera paid You ₹400.00, 5 Mar 2026',
      'Rahul paid You ₹100.00, 2 Mar 2026',
    ]);
    await fireEvent.press(rows[0]!);
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/settlements/8');
  });
});

describe('SettlementDetailsScreen', () => {
  const details = {
    id: 8,
    groupId: 10,
    group: { id: 10, name: 'Goa trip', isArchived: false },
    from: MEERA,
    to: SELF,
    amountPaise: 40000,
    date: '2026-03-05',
    notes: 'UPI',
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };

  it('shows the record and deletes only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRepos.settlements.findDetails.mockResolvedValue(details);
    mockRepos.settlements.remove.mockResolvedValue(undefined);
    await renderScreen(<SettlementDetailsScreen settlementId={8} />);

    expect(await screen.findByRole('header', { name: 'Meera paid You' })).toBeOnTheScreen();
    expect(screen.getByText('₹400.00')).toBeOnTheScreen();
    expect(screen.getByText('UPI')).toBeOnTheScreen();
    await press('Edit payment');
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/settlements/8/edit');

    await press('Delete payment');
    expect(mockRepos.settlements.remove).not.toHaveBeenCalled();
    await act(async () => {
      (alert.mock.calls[0]![2] as AlertButton[])[1]!.onPress!();
    });
    expect(mockRepos.settlements.remove).toHaveBeenCalledWith(8);
    expect(notify).toHaveBeenCalledWith('Payment deleted');
  });

  it('is read-only in an archived group', async () => {
    mockRepos.settlements.findDetails.mockResolvedValue({
      ...details,
      group: { ...details.group, isArchived: true },
    });
    await renderScreen(<SettlementDetailsScreen settlementId={8} />);

    expect(await screen.findByText(/its payments are read-only/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete payment' })).not.toBeOnTheScreen();
  });
});
