import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useBooksRepository } from '../../data/useBooksRepository';
import { readingStatus, type Book } from '../../domain/models/book';
import { BookGate } from '../components/BookGate';
import { ReadingProgressPanel } from '../components/ReadingProgressPanel';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';
import { useBook } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

export function BookDetailsScreen({ bookId }: { bookId: number | null }) {
  const router = useRouter();
  const { state, retry } = useBook(bookId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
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
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteBook = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await repository.remove(book.id);
      notify('Book deleted');
      router.dismissTo(bookRoutes.library);
    } catch (error) {
      reportBooksError('delete book', error);
      setDeleting(false);
      setDeleteError(BOOK_ERROR_MESSAGES.delete);
    }
  };

  const confirmDelete = () =>
    confirmDestructive({
      title: 'Delete this book?',
      message: `"${book.title}" and its reading progress will be removed from this device. This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => void deleteBook(),
    });

  const completed = readingStatus(book) === 'completed';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {book.title}
        </AppText>
        <AppText variant="body" tone={book.author ? 'secondary' : 'muted'}>
          {book.author ?? 'Author not added'}
        </AppText>
      </View>

      <View style={styles.progress}>
        <ReadingProgressPanel currentPage={book.currentPage} totalPages={book.totalPages} />
        <Button
          label="Update progress"
          icon={completed ? 'bookmark-check-outline' : 'bookmark-outline'}
          onPress={() => router.push(bookRoutes.progress(book.id))}
          disabled={deleting}
        />
      </View>

      <View style={styles.section}>
        <AppText variant="sectionTitle">Notes</AppText>
        <AppText variant="body" tone={book.notes ? 'primary' : 'muted'} selectable={!!book.notes}>
          {book.notes ?? 'No notes yet.'}
        </AppText>
      </View>

      <View style={[styles.manage, { borderTopColor: colors.divider }]}>
        {deleteError ? <InlineNotice tone="danger" message={deleteError} /> : null}
        <Button
          label="Edit book"
          variant="outline"
          icon="pencil-outline"
          onPress={() => router.push(bookRoutes.edit(book.id))}
          disabled={deleting}
        />
        <Button
          label="Delete book"
          variant="destructive"
          icon="trash-can-outline"
          onPress={confirmDelete}
          busy={deleting}
          accessibilityHint="Asks for confirmation before deleting"
        />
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
  progress: { gap: spacing.md },
  section: { gap: spacing.sm },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
});
