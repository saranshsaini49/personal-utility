import { act, fireEvent, screen } from '@testing-library/react-native';

import type { HabitsRepository } from '@/features/habits/data/habits.repository';
import { AddHabitScreen, HabitsTodayScreen } from '@/features/habits';
import type { HabitWithHistory } from '@/features/habits/domain/models/habit';
import { EVERY_DAY, maskFromWeekdays, weekdayOf } from '@/features/habits/domain/schedule';
import { addDays, toIsoDate } from '@/shared/dates';
import { notify } from '@/shared/feedback';

import { renderScreen } from '../../../helpers/screen';

type Mocked<T> = { [K in keyof T]: jest.Mock };
const mockRepo: Mocked<HabitsRepository> = {
  list: jest.fn(),
  findDetails: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  setArchived: jest.fn(),
  setCompletion: jest.fn(),
};
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };

jest.mock('@/features/habits/data/useHabitsRepository', () => ({
  useHabitsRepository: () => mockRepo,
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

const today = toIsoDate(new Date());
const notToday = maskFromWeekdays([((weekdayOf(today) + 1) % 7) as 0]);
const habit = (
  id: number,
  name: string,
  overrides: Partial<HabitWithHistory> = {},
): HabitWithHistory => ({
  id,
  name,
  description: null,
  scheduleDays: EVERY_DAY,
  startDate: addDays(today, -3),
  isArchived: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  completions: [],
  ...overrides,
});

beforeEach(() => jest.clearAllMocks());

describe('HabitsTodayScreen', () => {
  it("shows today's scheduled habits with progress, and marks one complete", async () => {
    mockRepo.list.mockResolvedValue([
      habit(1, 'Read', { completions: [addDays(today, -2), addDays(today, -1)] }),
      habit(2, 'Stretch'),
      habit(3, 'Swim', { scheduleDays: notToday }),
    ]);
    await renderScreen(<HabitsTodayScreen />);

    expect(await screen.findByText('0 of 2 done')).toBeOnTheScreen();
    expect(screen.queryByText('Swim')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Read, 2-day streak')).toBeOnTheScreen();

    mockRepo.setCompletion.mockResolvedValue(undefined);
    mockRepo.list.mockResolvedValue([
      habit(1, 'Read', { completions: [addDays(today, -2), addDays(today, -1), today] }),
      habit(2, 'Stretch'),
      habit(3, 'Swim', { scheduleDays: notToday }),
    ]);
    await act(async () => {
      fireEvent.press(screen.getByRole('checkbox', { name: 'Read, not done yet' }));
    });

    expect(mockRepo.setCompletion).toHaveBeenCalledWith(1, today, true, today);
    expect(await screen.findByText('1 of 2 done')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Read, done today' })).toBeChecked();
    expect(screen.getByLabelText('Read, 3-day streak')).toBeOnTheScreen();
  });

  it('undoes a completion and celebrates when everything is done', async () => {
    mockRepo.list.mockResolvedValue([habit(1, 'Read', { completions: [today] })]);
    await renderScreen(<HabitsTodayScreen />);

    expect(await screen.findByText('All done for today. Nice work!')).toBeOnTheScreen();
    mockRepo.setCompletion.mockResolvedValue(undefined);
    await act(async () => {
      fireEvent.press(screen.getByRole('checkbox', { name: 'Read, done today' }));
    });
    expect(mockRepo.setCompletion).toHaveBeenCalledWith(1, today, false, today);
  });

  it('distinguishes no habits from nothing scheduled today, and shows errors', async () => {
    mockRepo.list.mockResolvedValue([]);
    const { unmount } = await renderScreen(<HabitsTodayScreen />);
    expect(await screen.findByText('Start your first habit')).toBeOnTheScreen();
    await unmount();

    mockRepo.list.mockResolvedValue([habit(3, 'Swim', { scheduleDays: notToday })]);
    const second = await renderScreen(<HabitsTodayScreen />);
    expect(await screen.findByText('Nothing scheduled today')).toBeOnTheScreen();
    await second.unmount();

    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockRepo.list.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await renderScreen(<HabitsTodayScreen />);
    expect(await screen.findByText('Your habits could not be loaded.')).toBeOnTheScreen();
  });
});

describe('AddHabitScreen', () => {
  it('requires a name and at least one weekday, then creates with today as start', async () => {
    mockRepo.create.mockResolvedValue({ id: 9 });
    await renderScreen(<AddHabitScreen />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Selected days' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create habit' }));
    expect(screen.getByText('Name the habit, e.g. Read 20 pages.')).toBeOnTheScreen();
    expect(screen.getByText('Choose at least one day.')).toBeOnTheScreen();
    expect(mockRepo.create).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Name'), ' Gym ');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Monday' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Thursday' }));
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Create habit' }));

    expect(mockRepo.create).toHaveBeenCalledWith(
      { name: 'Gym', description: null, scheduleDays: 0b0001001 },
      today,
    );
    expect(notify).toHaveBeenCalledWith('Habit created');
    expect(mockRouter.replace).toHaveBeenCalledWith('/habits/9');
  });
});
