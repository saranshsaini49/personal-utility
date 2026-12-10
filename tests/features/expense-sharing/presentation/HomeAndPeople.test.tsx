import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { SharingError } from '@/features/expense-sharing/domain/errors';
import {
  AddPersonScreen,
  EditPersonScreen,
  PeopleScreen,
  SharingHomeScreen,
} from '@/features/expense-sharing';
import { notify } from '@/shared/feedback';

import { doubleTap, renderScreen } from '../../../helpers/screen';

import {
  createMockRepositories,
  createMockRouter,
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

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockRepos.people.getSelf.mockResolvedValue(null);
  mockRepos.people.list.mockResolvedValue([]);
  mockRepos.groups.list.mockResolvedValue([]);
});

describe('SharingHomeScreen', () => {
  it('asks for the owner name on first use and creates the self participant', async () => {
    mockRepos.people.createSelf.mockImplementation(async (name: string) => {
      mockRepos.people.getSelf.mockResolvedValue({ ...SELF, name });
      return { ...SELF, name };
    });
    await renderScreen(<SharingHomeScreen />);

    expect(await screen.findByText('Set up Expense Sharing')).toBeOnTheScreen();
    await press('Continue');
    expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
    expect(mockRepos.people.createSelf).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Your name'), '  Asha  ');
    await press('Continue');

    expect(mockRepos.people.createSelf).toHaveBeenCalledWith('Asha');
    expect(notify).toHaveBeenCalledWith('Welcome, Asha');
    expect(await screen.findByText('Active groups')).toBeOnTheScreen();
  });

  it('shows an empty state with a create action and no invented balances', async () => {
    mockRepos.people.getSelf.mockResolvedValue(SELF);
    mockRepos.people.list.mockResolvedValue([SELF]);
    await renderScreen(<SharingHomeScreen />);

    expect(await screen.findByText('No groups yet')).toBeOnTheScreen();
    expect(screen.getByText('1 person, including you')).toBeOnTheScreen();
    expect(screen.queryByText(/owe|balance|₹/i)).not.toBeOnTheScreen();
    await press('Create a group');
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/groups/new');
  });

  it('lists active groups with member count and date range', async () => {
    mockRepos.people.getSelf.mockResolvedValue(SELF);
    mockRepos.groups.list.mockResolvedValue([
      makeGroupSummary(),
      makeGroupSummary({ id: 11, name: 'Flat', startDate: null, endDate: null, memberCount: 2 }),
    ]);
    await renderScreen(<SharingHomeScreen />);

    expect(await screen.findByLabelText('Goa trip, 3 members, 1 – 8 Mar 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Flat, 2 members')).toBeOnTheScreen();
    expect(mockRepos.groups.list).toHaveBeenCalledWith({ archived: false, limit: 6 });

    await fireEvent.press(screen.getByLabelText('Flat, 2 members'));
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/groups/11');
    await press('New group');
    expect(mockRouter.push).toHaveBeenCalledWith('/sharing/groups/new');
  });

  it('shows an error with retry when loading fails', async () => {
    mockRepos.people.getSelf.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await renderScreen(<SharingHomeScreen />);

    expect(await screen.findByText('People could not be loaded.')).toBeOnTheScreen();
    mockRepos.people.getSelf.mockResolvedValue(SELF);
    await press('Try again');
    expect(await screen.findByText('Active groups')).toBeOnTheScreen();
  });
});

describe('PeopleScreen', () => {
  it('lists people with self marked, and searches through the repository', async () => {
    mockRepos.people.list.mockResolvedValue([SELF, makePerson()]);
    await renderScreen(<PeopleScreen />);

    expect(await screen.findByLabelText('Asha, you')).toBeOnTheScreen();
    expect(screen.getByText('You')).toBeOnTheScreen();
    expect(screen.getByLabelText('Rahul')).toBeOnTheScreen();

    mockRepos.people.list.mockResolvedValue([]);
    await fireEvent.changeText(screen.getByLabelText('Search people by name'), 'zz');
    expect(mockRepos.people.list).toHaveBeenLastCalledWith({ archived: false, search: 'zz' });
    expect(await screen.findByText('No one found')).toBeOnTheScreen();
  });

  it('shows archived people separately, without an add action', async () => {
    mockRepos.people.list.mockResolvedValue([SELF]);
    await renderScreen(<PeopleScreen />);
    await screen.findByLabelText('Asha, you');
    expect(screen.getByRole('button', { name: 'Add person' })).toBeOnTheScreen();

    mockRepos.people.list.mockResolvedValue([makePerson({ id: 5, name: 'Old', isArchived: true })]);
    await fireEvent.press(screen.getByRole('tab', { name: 'Archived' }));

    expect(mockRepos.people.list).toHaveBeenLastCalledWith({ archived: true, search: '' });
    expect(await screen.findByLabelText('Old, archived')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add person' })).not.toBeOnTheScreen();
  });
});

describe('AddPersonScreen', () => {
  it('requires a name and shows duplicate-name feedback on the field', async () => {
    mockRepos.people.create.mockRejectedValue(new SharingError('duplicate-name'));
    await renderScreen(<AddPersonScreen />);

    await press('Save person');
    expect(screen.getByText('Enter a name.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Name'), 'rahul');
    await press('Save person');

    expect(await screen.findByText(/Someone with this name already exists/)).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('saves once even when tapped twice, then returns', async () => {
    mockRepos.people.create.mockResolvedValue(makePerson({ name: 'Meera' }));
    await renderScreen(<AddPersonScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), '  Meera ');

    await doubleTap(screen.getByRole('button', { name: 'Save person' }));

    expect(mockRepos.people.create).toHaveBeenCalledTimes(1);
    expect(mockRepos.people.create).toHaveBeenCalledWith('Meera');
    expect(notify).toHaveBeenCalledWith('Meera added');
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe('EditPersonScreen', () => {
  it('renames a person', async () => {
    mockRepos.people.findById.mockResolvedValue(makePerson());
    mockRepos.people.rename.mockResolvedValue(makePerson({ name: 'Rahul K' }));
    await renderScreen(<EditPersonScreen personId={2} />);

    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Rahul K');
    await press('Save name');

    expect(mockRepos.people.rename).toHaveBeenCalledWith(2, 'Rahul K');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('archives only after confirmation, mentioning their groups', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRepos.people.findById.mockResolvedValue(makePerson());
    mockRepos.people.activeGroupCount.mockResolvedValue(2);
    mockRepos.people.setArchived.mockResolvedValue(makePerson({ isArchived: true }));
    await renderScreen(<EditPersonScreen personId={2} />);

    await press('Archive person');
    expect(mockRepos.people.setArchived).not.toHaveBeenCalled();

    const [title, message, buttons] = alert.mock.calls[0]!;
    expect(title).toBe('Archive Rahul?');
    expect(message).toContain('stay in their 2 groups');
    await act(async () => {
      (buttons as AlertButton[])[1]!.onPress!();
    });

    expect(mockRepos.people.setArchived).toHaveBeenCalledWith(2, true);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('never offers archiving for self', async () => {
    mockRepos.people.findById.mockResolvedValue(SELF);
    await renderScreen(<EditPersonScreen personId={1} />);

    expect(await screen.findByLabelText('Your name')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Archive person' })).not.toBeOnTheScreen();
  });

  it('offers restore for an archived person', async () => {
    mockRepos.people.findById.mockResolvedValue(makePerson({ isArchived: true }));
    mockRepos.people.setArchived.mockResolvedValue(makePerson());
    await renderScreen(<EditPersonScreen personId={2} />);

    await press('Restore person');

    expect(mockRepos.people.setArchived).toHaveBeenCalledWith(2, false);
    expect(notify).toHaveBeenCalledWith('Rahul restored');
  });

  it('shows "Person not found" for an unknown id', async () => {
    mockRepos.people.findById.mockResolvedValue(null);
    await renderScreen(<EditPersonScreen personId={99} />);

    expect(await screen.findByText('Person not found')).toBeOnTheScreen();
  });
});
