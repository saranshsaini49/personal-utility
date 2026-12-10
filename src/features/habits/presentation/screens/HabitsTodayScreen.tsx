import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { toIsoDate } from '@/shared/dates';

import { useHabitsRepository } from '../../data/useHabitsRepository';
import type { HabitWithHistory } from '../../domain/models/habit';
import { isScheduledOn } from '../../domain/schedule';
import { computeStats } from '../../domain/stats';
import { HabitCheckRow } from '../components/HabitCheckRow';
import { describeHabitError, HABIT_MESSAGES } from '../errors';
import { longDay, streakCaption } from '../habitLabels';
import { useHabits } from '../hooks/useHabitQueries';
import { habitRoutes } from '../routes';

interface TodayItem {
  habit: HabitWithHistory;
  done: boolean;
  caption: string;
}

/** Active habits scheduled today, with completion and streak. Pure; exported for tests. */
export function todayItems(habits: readonly HabitWithHistory[], today: string): TodayItem[] {
  return habits
    .filter((habit) => habit.startDate <= today && isScheduledOn(habit.scheduleDays, today))
    .map((habit) => {
      const completions = new Set(habit.completions);
      const stats = computeStats({
        scheduleDays: habit.scheduleDays,
        startDate: habit.startDate,
        completions,
        today,
      });
      return { habit, done: completions.has(today), caption: streakCaption(stats.currentStreak) };
    });
}

export function HabitsTodayScreen() {
  const router = useRouter();
  const repository = useHabitsRepository();
  const { state, retry, refresh } = useHabits(false);
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const today = toIsoDate(new Date());

  const items = useMemo(
    () => (state.status === 'ready' ? todayItems(state.data, today) : []),
    [state, today],
  );
  const doneCount = items.filter((item) => item.done).length;

  const open = useCallback((id: number) => router.push(habitRoutes.details(id)), [router]);
  const create = useCallback(() => router.push(habitRoutes.new), [router]);
  const toggle = useCallback(
    async (id: number, done: boolean) => {
      setPending((current) => new Set(current).add(id));
      setError(null);
      try {
        await repository.setCompletion(id, today, done, today);
        await refresh();
      } catch (reason) {
        setError(describeHabitError('toggle', reason, HABIT_MESSAGES.toggle));
      } finally {
        setPending((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        });
      }
    },
    [repository, refresh, today],
  );

  const heading = longDay(today);

  if (state.status === 'loading') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <LoadingView label="Loading habits" />
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={HABIT_MESSAGES.load}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      </Screen>
    );
  }

  const hasHabits = state.data.length > 0;

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      {!hasHabits ? (
        <MessageView
          icon="checkbox-marked-circle-plus-outline"
          title="Start your first habit"
          message="Pick something small you want to do regularly. Tick it off each day and watch your streak grow."
          actionLabel="Create a habit"
          actionIcon="plus"
          onAction={create}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.habit.id)}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.flex}>
                  <AppText variant="caption" tone="muted">
                    Today
                  </AppText>
                  <AppText accessibilityRole="header" variant="screenTitle">
                    {heading}
                  </AppText>
                </View>
                <Button
                  label="All habits"
                  variant="text"
                  onPress={() => router.push(habitRoutes.all)}
                />
              </View>
              {items.length > 0 ? (
                <Card style={styles.progress}>
                  <View style={styles.titleRow}>
                    <AppText variant="cardTitle" accessibilityLiveRegion="polite">
                      {doneCount} of {items.length} done
                    </AppText>
                    <AppText variant="label" tone="secondary">
                      {Math.floor((doneCount * 100) / items.length)}%
                    </AppText>
                  </View>
                  <ProgressBar
                    value={doneCount / items.length}
                    size="md"
                    color={doneCount === items.length ? 'success' : 'primary'}
                    accessibilityLabel={`${doneCount} of ${items.length} habits done today`}
                  />
                </Card>
              ) : null}
              {error ? <InlineNotice tone="danger" message={error} /> : null}
              {items.length > 0 && doneCount === items.length ? (
                <InlineNotice tone="success" message="All done for today. Nice work!" />
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <MessageView
              icon="calendar-check-outline"
              title="Nothing scheduled today"
              message="None of your habits are planned for today. Enjoy the day off."
              actionLabel="See all habits"
              onAction={() => router.push(habitRoutes.all)}
            />
          }
          renderItem={({ item }) => (
            <HabitCheckRow
              id={item.habit.id}
              name={item.habit.name}
              caption={item.caption}
              done={item.done}
              pending={pending.has(item.habit.id)}
              onToggle={(id, done) => void toggle(id, done)}
              onOpen={open}
            />
          )}
        />
      )}
      {hasHabits ? <FloatingActionButton label="New habit" icon="plus" onPress={create} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.fabClearance,
    flexGrow: 1,
  },
  header: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  flex: { flex: 1 },
  progress: { gap: spacing.md },
  separator: { height: spacing.md },
});
