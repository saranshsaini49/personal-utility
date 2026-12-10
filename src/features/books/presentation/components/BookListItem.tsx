import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';

import {
  displayPercent,
  READING_STATUS_LABELS,
  readingStatus,
  type BookSummary,
} from '../../domain/models/book';

import { BookProgress } from './BookProgress';
import { ReadingStatusBadge } from './ReadingStatusBadge';

interface BookListItemProps {
  book: BookSummary;
  onPress: (id: number) => void;
}

/** Memoized: only re-renders when its own book changes, not when the list re-renders. */
export const BookListItem = memo(function BookListItem({ book, onPress }: BookListItemProps) {
  const status = readingStatus(book);
  const summary = [
    book.title,
    book.author,
    READING_STATUS_LABELS[status],
    `${displayPercent(book)}% read`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card
      onPress={() => onPress(book.id)}
      accessibilityLabel={summary}
      accessibilityHint="Opens the book details"
      style={styles.card}
    >
      <View style={styles.heading}>
        <View style={styles.titles}>
          <AppText variant="cardTitle" numberOfLines={2}>
            {book.title}
          </AppText>
          {book.author ? (
            <AppText variant="bodySmall" tone="secondary" numberOfLines={1}>
              {book.author}
            </AppText>
          ) : null}
        </View>
        <ReadingStatusBadge status={status} />
      </View>
      <BookProgress currentPage={book.currentPage} totalPages={book.totalPages} />
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  titles: { flex: 1, gap: spacing.xxs },
});
