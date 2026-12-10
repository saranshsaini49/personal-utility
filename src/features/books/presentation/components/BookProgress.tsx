import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { ProgressBar } from '@/shared/components/ProgressBar';

import { displayPercent, readingStatus } from '../../domain/models/book';
import { READING_STATUS_STYLE } from '../readingStatusStyle';

interface BookProgressProps {
  currentPage: number;
  totalPages: number;
}

/** Compact progress for list rows: "120 / 300 pages", percentage and a thin bar. */
export const BookProgress = memo(function BookProgress({
  currentPage,
  totalPages,
}: BookProgressProps) {
  const progress = { currentPage, totalPages };
  const percent = displayPercent(progress);
  const { progressColor } = READING_STATUS_STYLE[readingStatus(progress)];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <AppText variant="caption" tone="secondary" style={styles.tabular}>
          {currentPage} / {totalPages} pages
        </AppText>
        <AppText variant="label" style={styles.tabular}>
          {percent}%
        </AppText>
      </View>
      <ProgressBar
        value={currentPage / totalPages}
        color={progressColor}
        accessibilityLabel={`${percent}% read`}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tabular: { fontVariant: ['tabular-nums'] },
});
