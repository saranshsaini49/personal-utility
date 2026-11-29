import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/components/Button';
import { Screen } from '@/shared/components/Screen';

import { useBooksRepository } from '../../data/useBooksRepository';
import {
  displayPercent,
  READING_STATUS_LABELS,
  readingStatus,
  remainingPages,
  type Book,
} from '../../domain/models/book';
import { BookGate } from '../components/BookGate';
import { BookProgress } from '../components/BookProgress';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';
import { useBook } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

export function BookDetailsScreen({ bookId }: { bookId: number | null }) {
  const router = useRouter();
  const { state, retry } = useBook(bookId);

  return (
    <Screen edges={['left', 'right', 'bottom']} padded={false}>
      <BookGate
        state={state}
        onRetry={retry}
        onMissing={() => router.dismissTo(bookRoutes.library)}
      >
        {(book) => <BookDetails book={book} />}
      </BookGate>
    </Screen>
  );
}

function BookDetails({ book }: { book: Book }) {
  const router = useRouter();
  const { colors } = useTheme();
  const repository = useBooksRepository();
  const [deleting, setDeleting] = useState(false);

  const deleteBook = async () => {
    setDeleting(true);
    try {
      await repository.remove(book.id);
      router.dismissTo(bookRoutes.library);
    } catch (error) {
      reportBooksError('delete book', error);
      setDeleting(false);
      Alert.alert('Delete failed', BOOK_ERROR_MESSAGES.delete);
    }
  };

  const confirmDelete = () =>
    Alert.alert(
      'Delete this book?',
      `"${book.title}" and its reading progress will be removed from this device. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void deleteBook() },
      ],
    );

  const stats = [
    { label: 'Status', value: READING_STATUS_LABELS[readingStatus(book)] },
    { label: 'Current page', value: String(book.currentPage) },
    { label: 'Total pages', value: String(book.totalPages) },
    { label: 'Remaining pages', value: String(remainingPages(book)) },
    { label: 'Progress', value: `${displayPercent(book)}%` },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
          {book.title}
        </Text>
        <Text style={[styles.author, { color: colors.textSecondary }]}>
          {book.author ?? 'Author not added'}
        </Text>
      </View>

      <BookProgress currentPage={book.currentPage} totalPages={book.totalPages} />

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.statRow}>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{stat.label}</Text>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{stat.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Notes</Text>
        <Text
          style={[styles.notes, { color: book.notes ? colors.textPrimary : colors.textSecondary }]}
        >
          {book.notes ?? 'No notes yet.'}
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label="Update progress"
          onPress={() => router.push(bookRoutes.progress(book.id))}
          disabled={deleting}
        />
        <Button
          label="Edit book"
          variant="secondary"
          onPress={() => router.push(bookRoutes.edit(book.id))}
          disabled={deleting}
        />
        <Button label="Delete book" variant="danger" onPress={confirmDelete} busy={deleting} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 24 },
  heading: { gap: 4 },
  title: { fontSize: 26, fontWeight: '700' },
  author: { fontSize: 16 },
  card: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 6 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  statLabel: { fontSize: 15 },
  statValue: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  section: { gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  notes: { fontSize: 15, lineHeight: 22 },
  actions: { gap: 12 },
});
