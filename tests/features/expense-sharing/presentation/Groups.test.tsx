import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import {
  CreateGroupScreen,
  GroupDetailsScreen,
  GroupsScreen,
  ManageMembersScreen,
} from '@/features/expense-sharing';
import { SharingError } from '@/features/expense-sharing/domain/errors';
import { notify } from '@/shared/feedback';

import { doubleTap, renderScreen } from '../../../helpers/screen';

import {
  createMockRepositories,
  createMockRouter,
  makeGroupDetails,
  makeGroupSummary,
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
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const pickDate = jest.mocked(DateTimePickerAndroid.open);

/** Simulates choosing `date` in the next native date dialog that opens. */
async function chooseDate(fieldLabel: RegExp, date: Date) {
  await fireEvent.press(screen.getByLabelText(fieldLabel));
  const options = pickDate.mock.calls.at(-1)![0];
  await act(async () => {
    options.onChange?.(
      { type: 'set', nativeEvent: { timestamp: date.getTime(), utcOffset: 0 } },
      date,
    );
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockRepos.people.getSelf.mockResolvedValue(SELF);
  mockRepos.people.list.mockResolvedValue([SELF, RAHUL, MEERA]);
  mockRepos.groups.list.mockResolvedValue([]);
});

describe('GroupsScreen', () => {
  it('lists active groups and switches to archived ones', async () => {
    mockRepos.groups.list.mockResolvedValue([makeGroupSummary()]);
    await renderScreen(<GroupsScreen />);

    expect(await screen.findByLabelText('Goa trip, 3 members, 1 – 8 Mar 2026')).toBeOnTheScreen();

    mockRepos.groups.list.mockResolvedValue([]);
    await fireEvent.press(screen.getByRole('tab', { name: 'Archived' }));

    expect(mockRepos.groups.list).toHaveBeenLastCalledWith({ archived: true, limit: undefined });
    expect(await screen.findByText('No archived groups')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'New group' })).not.toBeOnTheScreen();
  });

  it('shows the empty state with a create action', async () => {
    await renderScreen(<GroupsScreen />);

    expect(await screen.findByText('No groups yet')).toBeOnTheScreen();
    await press('Create a group');
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/groups/new');
  });

  it('shows an error with retry', async () => {
    mockRepos.groups.list.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await renderScreen(<GroupsScreen />);

    expect(await screen.findByText('Groups could not be loaded.')).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();
  });
});

describe('CreateGroupScreen', () => {
  it('includes self automatically and locked, and saves the selected members', async () => {
    mockRepos.groups.create.mockResolvedValue({ ...makeGroupDetails({ id: 42 }) });
    await renderScreen(<CreateGroupScreen />);

    const selfRow = await screen.findByRole('checkbox', { name: 'Asha, you, Always included' });
    expect(selfRow).toBeChecked();
    expect(selfRow).toBeDisabled();
    expect(screen.getByText('Just you so far')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Rahul' }));
    expect(screen.getByRole('checkbox', { name: 'Rahul' })).toBeChecked();
    expect(screen.getByText('You and 1 other')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Group name'), '  Goa  trip ');
    await press('Create group');

    expect(mockRepos.groups.create).toHaveBeenCalledWith(
      { name: 'Goa trip', description: null, startDate: null, endDate: null },
      [1, 2],
    );
    expect(notify).toHaveBeenCalledWith('Group created');
    expect(mockRouter.replace).toHaveBeenCalledWith('/sharing/groups/42');
  });

  it('validates the name and the date range before saving', async () => {
    await renderScreen(<CreateGroupScreen />);
    await screen.findByLabelText('Group name');

    await press('Create group');
    expect(screen.getByText('Enter a group name.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Group name'), 'Goa');
    await chooseDate(/^Start date/, new Date(2026, 2, 8));
    await chooseDate(/^End date/, new Date(2026, 2, 1));
    await press('Create group');

    expect(screen.getByText('The end date cannot be before the start date.')).toBeOnTheScreen();
    expect(mockRepos.groups.create).not.toHaveBeenCalled();

    // The end date dialog is limited to days on or after the start date.
    expect(pickDate.mock.calls.at(-1)![0].minimumDate).toEqual(new Date(2026, 2, 8));
  });

  it('saves picked dates as calendar days, and clears an optional date', async () => {
    mockRepos.groups.create.mockResolvedValue(makeGroupDetails({ id: 7 }));
    await renderScreen(<CreateGroupScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Group name'), 'Goa');

    await chooseDate(/^Start date/, new Date(2026, 2, 1, 22, 30));
    expect(screen.getByLabelText('Start date (optional): 1 Mar 2026')).toBeOnTheScreen();
    await chooseDate(/^End date/, new Date(2026, 2, 8));
    await press('Clear end date');
    await press('Create group');

    expect(mockRepos.groups.create).toHaveBeenCalledWith(
      { name: 'Goa', description: null, startDate: '2026-03-01', endDate: null },
      [1],
    );
  });

  it('adds a new person inline and selects them, without leaving the flow', async () => {
    mockRepos.people.create.mockResolvedValue(makePerson({ id: 9, name: 'Kiran' }));
    await renderScreen(<CreateGroupScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Add someone new'), 'Kiran');
    await press('Add and select');

    expect(mockRepos.people.create).toHaveBeenCalledWith('Kiran');
    expect(await screen.findByRole('checkbox', { name: 'Kiran' })).toBeChecked();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('selects an existing active person instead of creating a duplicate', async () => {
    await renderScreen(<CreateGroupScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Add someone new'), ' rahul ');
    await press('Add and select');

    expect(mockRepos.people.create).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox', { name: 'Rahul' })).toBeChecked();
    expect(screen.getByText(/already in your people/)).toBeOnTheScreen();
  });

  it('explains when the name belongs to an archived person', async () => {
    mockRepos.people.create.mockRejectedValue(new SharingError('duplicate-name'));
    await renderScreen(<CreateGroupScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Add someone new'), 'Old friend');
    await press('Add and select');

    expect(await screen.findByText(/An archived person has this name/)).toBeOnTheScreen();
  });

  it('keeps the form and explains when the save is rolled back', async () => {
    mockRepos.groups.create.mockRejectedValue(new SharingError('person-archived'));
    await renderScreen(<CreateGroupScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Group name'), 'Goa');

    await press('Create group');

    expect(await screen.findByText(/Someone you picked has been archived/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Group name')).toHaveDisplayValue('Goa');
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('creates the group once when Create is tapped twice', async () => {
    mockRepos.groups.create.mockResolvedValue(makeGroupDetails({ id: 4 }));
    await renderScreen(<CreateGroupScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Group name'), 'Goa');

    await doubleTap(screen.getByRole('button', { name: 'Create group' }));

    expect(mockRepos.groups.create).toHaveBeenCalledTimes(1);
  });

  it('sends a user without a self participant to setup', async () => {
    mockRepos.people.getSelf.mockResolvedValue(null);
    await renderScreen(<CreateGroupScreen />);

    expect(await screen.findByText('Set up your name first')).toBeOnTheScreen();
    await press('Set up');
    expect(mockRouter.replace).toHaveBeenCalledWith('/sharing');
  });
});

describe('GroupDetailsScreen', () => {
  it('shows details, members with self marked, and the empty expense history', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(
      makeGroupDetails({
        members: [SELF, RAHUL, makePerson({ id: 4, name: 'Old', isArchived: true })],
      }),
    );
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    expect(await screen.findByRole('header', { name: 'Goa trip' })).toBeOnTheScreen();
    expect(screen.getByText('Beach week')).toBeOnTheScreen();
    expect(screen.getByLabelText('Dates: 1 – 8 Mar 2026')).toBeOnTheScreen();
    expect(screen.getByText('3 members')).toBeOnTheScreen();
    expect(screen.getByLabelText('Asha, you')).toBeOnTheScreen();
    expect(screen.getByLabelText('Old, archived')).toBeOnTheScreen();
    expect(await screen.findByText(/No expenses yet/)).toBeOnTheScreen();
    expect(mockRepos.expenses.listForGroup).toHaveBeenCalledWith(10);

    await press('Manage');
    await press('Edit group');
    await press('Add expense');
    expect(mockRouter.push).toHaveBeenNthCalledWith(1, '/sharing/groups/10/members');
    expect(mockRouter.push).toHaveBeenNthCalledWith(2, '/sharing/groups/10/edit');
    expect(mockRouter.push).toHaveBeenNthCalledWith(3, '/sharing/groups/10/expenses/new');
  });

  it('archives only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails());
    mockRepos.groups.setArchived.mockResolvedValue(makeGroupDetails({ isArchived: true }));
    await renderScreen(<GroupDetailsScreen groupId={10} />);
    await screen.findByText('Goa trip');

    await press('Archive group');
    expect(mockRepos.groups.setArchived).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    expect(buttons.map((button) => button.text)).toEqual(['Cancel', 'Archive']);

    await act(async () => {
      buttons[1]!.onPress!();
    });
    expect(mockRepos.groups.setArchived).toHaveBeenCalledWith(10, true);
    expect(notify).toHaveBeenCalledWith('Group archived');
  });

  it('is read-only when archived, offering only restore', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ isArchived: true }));
    await renderScreen(<GroupDetailsScreen groupId={10} />);

    expect(await screen.findByText(/archived and read-only/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Manage' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit group' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add expense' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Restore group' })).toBeOnTheScreen();
  });

  it('shows "Group not found" for an unknown id', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(null);
    await renderScreen(<GroupDetailsScreen groupId={99} />);

    expect(await screen.findByText('Group not found')).toBeOnTheScreen();
  });
});

describe('ManageMembersScreen', () => {
  beforeEach(() => {
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ members: [SELF, RAHUL] }));
  });

  it('starts from the current members, keeps self locked, and saves changes', async () => {
    mockRepos.groups.setMembers.mockResolvedValue(2);
    await renderScreen(<ManageMembersScreen groupId={10} />);

    expect(await screen.findByRole('checkbox', { name: 'Rahul' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Meera' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Asha, you, Always included' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Rahul' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Meera' }));
    expect(screen.getByText(/Saving removes 1 person from this group/)).toBeOnTheScreen();

    await press('Save members');

    expect(mockRepos.groups.setMembers).toHaveBeenCalledWith(10, [1, 3]);
    expect(notify).toHaveBeenCalledWith('Members updated');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('keeps archived members locked so they are not removed by accident', async () => {
    const old = makePerson({ id: 4, name: 'Old', isArchived: true });
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ members: [SELF, old] }));
    await renderScreen(<ManageMembersScreen groupId={10} />);

    const row = await screen.findByRole('checkbox', {
      name: 'Old, archived, Archived, stays in this group',
    });
    expect(row).toBeChecked();
    expect(row).toBeDisabled();
  });

  it('refuses changes to an archived group', async () => {
    mockRepos.groups.findDetails.mockResolvedValue(makeGroupDetails({ isArchived: true }));
    await renderScreen(<ManageMembersScreen groupId={10} />);

    expect(await screen.findByText('This group is archived')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save members' })).not.toBeOnTheScreen();
  });
});
