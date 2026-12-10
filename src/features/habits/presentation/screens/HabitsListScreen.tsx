import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { borderWidth, iconSize, layout, radius, spacing, useTheme } from '@/core/theme';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { toIsoDate } from '@/shared/dates';

import { describeSchedule } from '../../domain/schedule';
import { computeStats } from '../../domain/stats';
import { HABIT_MESSAGES } from '../errors';
import { streakCaption } from '../habitLabels';
import { useHabits } from '../hooks/useHabitQueries';
import { habitRoutes } from '../routes';

const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
] as const;

/** All habits, active or archived, for management. */
export function HabitsListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const archived = filter === 'archived';
  const { state, retry } = useHabits(archived);
  const today = toIsoDate(new Date());

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <View style={styles.filter}>
        <SegmentedControl
          accessibilityLabel="Show habits"
          segments={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      </View>
      {state.status === 'loading' ? <LoadingView label="Loading habits" /> : null}
      {state.status === 'error' ? (
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={HABIT_MESSAGES.load}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      ) : null}
      {state.status === 'ready' ? (
        <FlatList
          data={state.data}
          keyExtractor={(habit) => String(habit.id)}
          contentContainerStyle={state.data.length === 0 ? styles.empty : styles.content}
          renderItem={({ item, index }) => {
            const stats = computeStats({
              scheduleDays: item.scheduleDays,
              startDate: item.startDate,
              completions: new Set(item.completions),
              today,
            });
            const subtitle = archived
              ? `${describeSchedule(item.scheduleDays)} · ${item.completions.length} completions`
              : `${describeSchedule(item.scheduleDays)} · ${streakCaption(stats.currentStreak)}`;
            return (
              <View
                style={
                  index > 0 && {
                    borderTopWidth: borderWidth.hairline,
                    borderTopColor: colors.divider,
                  }
                }
              >
                <ListRow
                  title={item.name}
                  subtitle={subtitle}
                  onPress={() => router.push(habitRoutes.details(item.id))}
                  accessibilityLabel={`${item.name}, ${subtitle}`}
                  accessibilityHint="Opens the habit"
                  leading={
                    <View
                      style={[
                        styles.tile,
                        { backgroundColor: archived ? colors.surfaceMuted : colors.primarySoft },
                      ]}
                    >
                      <Icon
                        name={archived ? 'archive-outline' : 'checkbox-marked-circle-outline'}
                        color={archived ? 'textMuted' : 'primary'}
                      />
                    </View>
                  }
                  trailing={<Icon name="chevron-right" size="lg" color="textMuted" />}
                />
              </View>
            );
          }}
          ListEmptyComponent={
            archived ? (
              <MessageView
                icon="archive-outline"
                title="No archived habits"
                message="Habits you archive are kept here with their full history."
              />
            ) : (
              <MessageView
                icon="checkbox-marked-circle-plus-outline"
                title="No active habits"
                message="Create a habit to start tracking it."
                actionLabel="Create a habit"
                actionIcon="plus"
                onAction={() => router.push(habitRoutes.new)}
              />
            )
          }
        />
      ) : null}
      {!archived && state.status === 'ready' && state.data.length > 0 ? (
        <FloatingActionButton
          label="New habit"
          icon="plus"
          onPress={() => router.push(habitRoutes.new)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filter: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  content: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.fabClearance },
  empty: { flexGrow: 1 },
  tile: {
    width: iconSize.xl + spacing.sm,
    height: iconSize.xl + spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
