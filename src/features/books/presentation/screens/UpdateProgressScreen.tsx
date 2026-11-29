import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { Screen } from '@/shared/components/Screen';
import { TextField } from '@/shared/components/TextField';

import { useBooksRepository } from '../../data/useBooksRepository';
import type { Book } from '../../domain/models/book';
import { validateCurrentPage } from '../../domain/validation/bookValidation';
import { BookGate } from '../components/BookGate';
import { BookProgress } from '../components/BookProgress';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';
import { useBook } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

export function UpdateProgressScreen({ bookId }: { bookId: number | null }) {
  const router = useRouter();
  const { state, retry } = useBook(bookId);

  return (
    <Screen edges={['left', 'right', 'bottom']} padded={false}>
      <BookGate
        state={state}
        onRetry={retry}
        onMissing={() => router.dismissTo(bookRoutes.library)}
      >
        {(book) => <ProgressForm key={book.id} book={book} onDone={router.back} />}
      </BookGate>
    </Screen>
  );
}

function ProgressForm({ book, onDone }: { book: Book; onDone: () => void }) {
  const { colors } = useTheme();
  const repository = useBooksRepository();
  const [page, setPage] = useState(String(book.currentPage));
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const draft = validateCurrentPage(page, book.totalPages);
  const preview = draft.ok ? draft.value : book.currentPage;

  const changePage = (text: string) => {
    setPage(text);
    setError(undefined);
  };

  const save = async () => {
    if (!draft.ok) {
      setError(draft.errors);
      return;
    }
    setSaving(true);
    try {
      if ((await repository.updateProgress(book.id, draft.value)) === null) {
        throw new Error(BOOK_ERROR_MESSAGES.missing);
      }
      onDone();
    } catch (saveError) {
      reportBooksError('update progress', saveError);
      setError(BOOK_ERROR_MESSAGES.save);
      setSaving(false);
    }
  };

  return (
    <FormLayout>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{book.title}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {book.totalPages} pages in total
        </Text>
      </View>
      <TextField
        label="Current page"
        value={page}
        onChangeText={changePage}
        error={error}
        hint={`Enter a page from 0 to ${book.totalPages}.`}
        keyboardType="number-pad"
        maxLength={6}
        selectTextOnFocus
      />
      <BookProgress currentPage={preview} totalPages={book.totalPages} />
      <View style={styles.actions}>
        <Button label="Save progress" onPress={save} busy={saving} />
        <Button
          label="Mark as finished"
          variant="secondary"
          onPress={() => changePage(String(book.totalPages))}
          disabled={saving}
        />
        <Button label="Cancel" variant="secondary" onPress={onDone} disabled={saving} />
      </View>
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  title: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 14 },
  actions: { gap: 12, marginTop: 4 },
});
