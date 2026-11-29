import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { BookSummary } from '../../domain/models/book';

import { BookProgress } from './BookProgress';

interface BookListItemProps {
  book: BookSummary;
  onPress: (id: number) => void;
}

/** Memoized: only re-renders when its own book changes, not when the list re-renders. */
export const BookListItem = memo(function BookListItem({ book, onPress }: BookListItemProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens the book details"
      onPress={() => onPress(book.id)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.heading}>
        <Text numberOfLines={2} style={[styles.title, { color: colors.textPrimary }]}>
          {book.title}
        </Text>
        {book.author ? (
          <Text numberOfLines={1} style={[styles.author, { color: colors.textSecondary }]}>
            {book.author}
          </Text>
        ) : null}
      </View>
      <BookProgress currentPage={book.currentPage} totalPages={book.totalPages} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 14 },
  pressed: { opacity: 0.7 },
  heading: { gap: 2 },
  title: { fontSize: 17, fontWeight: '700' },
  author: { fontSize: 14 },
});
