import { StyleSheet, View } from 'react-native';

import { borderWidth, iconSize, radius, spacing, useTheme, type ColorPalette } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';
import { formatDate } from '@/shared/dates';

import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../../domain/schedule';
import type { DayState, WeekHistory as Week } from '../../domain/stats';

const STATE_LABEL: Record<DayState, string> = {
  done: 'done',
  missed: 'missed',
  today: 'today, not done yet',
  off: 'not scheduled',
  'not-started': 'before the habit started',
  future: 'upcoming',
};

function cellStyle(state: DayState, colors: ColorPalette) {
  switch (state) {
    case 'done':
      return { backgroundColor: colors.success, borderColor: colors.success };
    case 'missed':
      return { backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft };
    case 'today':
      return { backgroundColor: colors.surface, borderColor: colors.primary };
    case 'future':
      // Upcoming scheduled days must stand out from days that are not scheduled.
      return { backgroundColor: colors.surface, borderColor: colors.textMuted };
    default:
      return { backgroundColor: 'transparent', borderColor: colors.divider };
  }
}

/** Monday–Sunday grid, one row per week, newest first. Meaning is in labels, not color alone. */
export function WeekHistory({ weeks }: { weeks: Week[] }) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        <View style={styles.weekLabel} />
        {WEEKDAY_SHORT.map((day) => (
          <AppText key={day} variant="tag" tone="muted" style={styles.cell}>
            {day.slice(0, 1)}
          </AppText>
        ))}
        <View style={styles.count} />
      </View>
      {weeks.map((week) => (
        <View
          key={week.weekStart}
          style={styles.row}
          accessible
          accessibilityLabel={`Week of ${formatDate(week.weekStart)}: ${week.completed} of ${week.scheduled} done. ${week.days
            .map((d, i) => `${WEEKDAY_LONG[i]} ${STATE_LABEL[d.state]}`)
            .join(', ')}`}
        >
          <AppText variant="caption" tone="muted" style={styles.weekLabel} numberOfLines={1}>
            {formatDate(week.weekStart).replace(/ \d{4}$/, '')}
          </AppText>
          {week.days.map((day) => (
            <View key={day.date} style={styles.cell}>
              <View style={[styles.dot, cellStyle(day.state, colors)]}>
                {day.state === 'done' ? <Icon name="check" size="sm" color="onPrimary" /> : null}
                {day.state === 'missed' ? <Icon name="close" size="sm" color="danger" /> : null}
              </View>
            </View>
          ))}
          <AppText variant="caption" tone="secondary" style={[styles.count, styles.tabular]}>
            {week.scheduled > 0 ? `${week.completed}/${week.scheduled}` : '–'}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  weekLabel: { width: iconSize.hero + spacing.lg },
  cell: { flex: 1, alignItems: 'center', textAlign: 'center' },
  dot: {
    width: iconSize.lg + spacing.xs,
    height: iconSize.lg + spacing.xs,
    borderRadius: radius.pill,
    borderWidth: borderWidth.thick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { width: iconSize.xl + spacing.sm, textAlign: 'right' },
  tabular: { fontVariant: ['tabular-nums'] },
});
