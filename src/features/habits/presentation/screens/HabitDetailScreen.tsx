import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { formatDate, toIsoDate } from '@/shared/dates';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useHabitsRepository } from '../../data/useHabitsRepository';
import type { HabitWithHistory } from '../../domain/models/habit';
import { describeSchedule, isScheduledOn } from '../../domain/schedule';
import { computeStats, weeklyHistory } from '../../domain/stats';
import { WeekHistory } from '../components/WeekHistory';
import { describeHabitError, HABIT_MESSAGES } from '../errors';
import { daysLabel, rateLabel } from '../habitLabels';
import { useHabit } from '../hooks/useHabitQueries';
import { habitRoutes } from '../routes';

const HISTORY_WEEKS = 8;

export function HabitDetailScreen({ habitId }: { habitId: number | null }) {
  const router = useRouter();
  const { state, retry, refresh } = useHabit(habitId);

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
        {(habit) => <HabitDetail habit={habit} onChanged={() => void refresh()} />}
      </RequestGate>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="sectionTitle" style={styles.tabular}>
        {value}
      </AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

function HabitDetail({ habit, onChanged }: { habit: HabitWithHistory; onChanged: () => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const repository = useHabitsRepository();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = toIsoDate(new Date());
  const input = {
    scheduleDays: habit.scheduleDays,
    startDate: habit.startDate,
    completions: new Set(habit.completions),
    today,
  };
  const stats = computeStats(input);
  const weeks = weeklyHistory(input, HISTORY_WEEKS);
  const scheduledToday = isScheduledOn(habit.scheduleDays, today);
  const doneToday = input.completions.has(today);

  const run = async (action: () => Promise<void>, fallback: string, success?: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (success) notify(success);
      onChanged();
    } catch (reason) {
      setError(describeHabitError('detail', reason, fallback));
    } finally {
      setBusy(false);
    }
  };

  const confirmArchive = () =>
    confirmDestructive({
      title: 'Archive this habit?',
      message: `"${habit.name}" will leave your daily checklist. Its ${habit.completions.length} completions are kept, and you can restore it at any time.`,
      confirmLabel: 'Archive',
      onConfirm: () =>
        void run(
          () => repository.setArchived(habit.id, true).then(() => undefined),
          HABIT_MESSAGES.save,
          'Habit archived',
        ),
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {habit.name}
        </AppText>
        {habit.description ? (
          <AppText variant="body" tone="secondary" selectable>
            {habit.description}
          </AppText>
        ) : null}
        <View style={styles.meta}>
          <AppText variant="bodySmall" tone="secondary">
            {describeSchedule(habit.scheduleDays)} · Since {formatDate(habit.startDate)}
          </AppText>
          {habit.isArchived ? <Badge label="Archived" icon="archive-outline" /> : null}
        </View>
      </View>

      {habit.isArchived ? (
        <InlineNotice message="This habit is archived. Its history is kept, but it is not on your daily checklist." />
      ) : scheduledToday ? (
        <Button
          label={doneToday ? 'Done today · Undo' : 'Mark done today'}
          icon={doneToday ? 'undo' : 'check'}
          variant={doneToday ? 'outline' : 'primary'}
          busy={busy}
          onPress={() =>
            void run(
              () => repository.setCompletion(habit.id, today, !doneToday, today),
              HABIT_MESSAGES.toggle,
            )
          }
        />
      ) : (
        <InlineNotice message="Not scheduled today." />
      )}

      <Card>
        <View style={styles.stats}>
          <Stat label="Current streak" value={daysLabel(stats.currentStreak)} />
          <Stat label="Best streak" value={daysLabel(stats.bestStreak)} />
          <Stat label="Completion" value={rateLabel(stats)} />
        </View>
        <AppText variant="caption" tone="muted" style={styles.statNote}>
          {stats.counted === 0
            ? 'Completion rate starts once a scheduled day has passed or is done.'
            : `${stats.completed} of ${stats.counted} scheduled days done. Today counts once it's done or over.`}
        </AppText>
      </Card>

      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="sectionTitle">
          Last {HISTORY_WEEKS} weeks
        </AppText>
        <WeekHistory weeks={weeks} />
      </View>

      <View style={[styles.manage, { borderTopColor: colors.divider }]}>
        {error ? <InlineNotice tone="danger" message={error} /> : null}
        {habit.isArchived ? (
          <Button
            label="Restore habit"
            variant="outline"
            icon="archive-arrow-up-outline"
            busy={busy}
            onPress={() =>
              void run(
                () => repository.setArchived(habit.id, false).then(() => undefined),
                HABIT_MESSAGES.save,
                'Habit restored',
              )
            }
          />
        ) : (
          <>
            <Button
              label="Edit habit"
              variant="outline"
              icon="pencil-outline"
              disabled={busy}
              onPress={() => router.push(habitRoutes.edit(habit.id))}
            />
            <Button
              label="Archive habit"
              variant="destructive"
              icon="archive-outline"
              busy={busy}
              onPress={confirmArchive}
              accessibilityHint="Asks for confirmation before archiving"
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: layout.sectionGap,
  },
  heading: { gap: spacing.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, gap: spacing.xxs },
  statNote: { marginTop: spacing.md },
  section: { gap: spacing.md },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
});
