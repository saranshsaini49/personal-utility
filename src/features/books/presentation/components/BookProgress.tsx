import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme, type ColorPalette } from '@/core/theme';
import { ProgressBar } from '@/shared/components/ProgressBar';

import {
  displayPercent,
  READING_STATUS_LABELS,
  readingStatus,
  type ReadingStatus,
} from '../../domain/models/book';

function statusColor(status: ReadingStatus, colors: ColorPalette): string {
  switch (status) {
    case 'completed':
      return colors.success;
    case 'reading':
      return colors.accent;
    case 'not-started':
      return colors.textSecondary;
  }
}

interface BookProgressProps {
  currentPage: number;
  totalPages: number;
}

/** Status badge, "current / total pages", percentage and progress bar. */
export const BookProgress = memo(function BookProgress({
  currentPage,
  totalPages,
}: BookProgressProps) {
  const { colors } = useTheme();
  const status = readingStatus({ currentPage, totalPages });
  const percent = displayPercent({ currentPage, totalPages });
  const color = statusColor(status, colors);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={[styles.badge, { borderColor: color }]}>
          <Text style={[styles.badgeText, { color }]}>{READING_STATUS_LABELS[status]}</Text>
        </View>
        <Text style={[styles.pages, { color: colors.textSecondary }]}>
          {currentPage} / {totalPages} pages · {percent}%
        </Text>
      </View>
      <ProgressBar
        value={currentPage / totalPages}
        color={color}
        accessibilityLabel={`${percent}% read`}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  pages: { fontSize: 13, fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'right' },
});
