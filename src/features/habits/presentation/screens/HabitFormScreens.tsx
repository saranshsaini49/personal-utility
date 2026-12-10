import { useRouter } from 'expo-router';

import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { toIsoDate } from '@/shared/dates';
import { notify } from '@/shared/feedback';

import { useHabitsRepository } from '../../data/useHabitsRepository';
import type { HabitInput } from '../../domain/models/habit';
import { EMPTY_HABIT_FORM, toHabitFormValues } from '../../domain/validation/habitValidation';
import { HabitForm } from '../components/HabitForm';
import { HABIT_MESSAGES } from '../errors';
import { useHabit } from '../hooks/useHabitQueries';
import { habitRoutes } from '../routes';

export function AddHabitScreen() {
  const router = useRouter();
  const repository = useHabitsRepository();

  const save = async (input: HabitInput) => {
    const habit = await repository.create(input, toIsoDate(new Date()));
    notify('Habit created');
    router.replace(habitRoutes.details(habit.id));
  };

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <HabitForm
        initialValues={EMPTY_HABIT_FORM}
        onSave={save}
        onCancel={router.back}
        submitLabel="Create habit"
      />
    </Screen>
  );
}

export function EditHabitScreen({ habitId }: { habitId: number | null }) {
  const router = useRouter();
  const repository = useHabitsRepository();
  const { state, retry } = useHabit(habitId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading habit"
        errorMessage={HABIT_MESSAGES.loadOne}
        notFound={{
          icon: 'help-circle-outline',
          title: 'Habit not found',
          message: HABIT_MESSAGES.missing,
          actionLabel: 'Back to habits',
          onAction: () => router.dismissTo(habitRoutes.today),
        }}
      >
        {(habit) =>
          habit.isArchived ? (
            <MessageView
              icon="archive-outline"
              title="This habit is archived"
              message="Restore it from its details screen to edit it."
              actionLabel="Back"
              onAction={router.back}
            />
          ) : (
            <HabitForm
              key={habit.id}
              initialValues={toHabitFormValues(habit)}
              onSave={async (input) => {
                await repository.update(habit.id, input);
                notify('Habit saved');
                router.back();
              }}
              onCancel={router.back}
              submitLabel="Save changes"
              scheduleNote="Changing the schedule recalculates streaks and rates using the new days. Your completions are kept."
            />
          )
        }
      </RequestGate>
    </Screen>
  );
}
