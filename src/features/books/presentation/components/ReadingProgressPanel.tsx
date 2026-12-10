import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { ProgressBar } from '@/shared/components/ProgressBar';

import { displayPercent, readingStatus, remainingPages } from '../../domain/models/book';
import { READING_STATUS_STYLE } from '../readingStatusStyle';

import { ReadingStatusBadge } from './ReadingStatusBadge';

interface ReadingProgressPanelProps {
  currentPage: number;
  totalPages: number;
}

/**
 * The single source of progress on the details and progress screens: percentage, status,
 * bar, and current / total / remaining pages. One card, so details never repeat.
 */
export const ReadingProgressPanel = memo(function ReadingProgressPanel({
  currentPage,
  totalPages,
}: ReadingProgressPanelProps) {
  const { colors } = useTheme();
  const progress = { currentPage, totalPages };
  const status = readingStatus(progress);
  const percent = displayPercent(progress);

  const stats = [
    { label: 'Current page', value: currentPage },
    { label: 'Total pages', value: totalPages },
    { label: 'Pages left', value: remainingPages(progress) },
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.headline}>
        <View>
          <AppText variant="metric" style={styles.tabular}>
            {percent}%
          </AppText>
          <AppText variant="caption" tone="muted">
            read
          </AppText>
        </View>
        <ReadingStatusBadge status={status} />
      </View>

      <ProgressBar
        value={currentPage / totalPages}
        size="md"
        color={READING_STATUS_STYLE[status].progressColor}
        accessibilityLabel={`${percent}% read`}
      />

      <View style={[styles.stats, { borderTopColor: colors.divider }]}>
        {stats.map((stat) => (
          <View
            key={stat.label}
            accessible
            accessibilityLabel={`${stat.label}: ${stat.value}`}
            style={styles.stat}
          >
            <AppText variant="sectionTitle" style={styles.tabular}>
              {stat.value}
            </AppText>
            <AppText variant="caption" tone="muted">
              {stat.label}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  headline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  stats: {
    flexDirection: 'row',
    borderTopWidth: borderWidth.hairline,
    paddingTop: spacing.lg,
  },
  stat: { flex: 1, gap: spacing.xxs },
  tabular: { fontVariant: ['tabular-nums'] },
});
