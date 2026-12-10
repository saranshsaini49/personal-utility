import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { IconButton } from '@/shared/components/IconButton';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { TextField } from '@/shared/components/TextField';
import { notify } from '@/shared/feedback';

import { useBooksRepository } from '../../data/useBooksRepository';
import { clampPage, type Book } from '../../domain/models/book';
import { validateCurrentPage } from '../../domain/validation/bookValidation';
import { BookGate } from '../components/BookGate';
import { ReadingProgressPanel } from '../components/ReadingProgressPanel';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';
import { useBook } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

export function UpdateProgressScreen({ bookId }: { bookId: number | null }) {
  const router = useRouter();
  const { state, retry } = useBook(bookId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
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

/** What saving would do, so a big jump or a reset is never a surprise. */
function changeNotice(book: Book, next: number) {
  if (next === book.currentPage) {
    return null;
  }
  if (next === book.totalPages) {
    return { tone: 'success' as const, message: 'Saving will mark this book as finished.' };
  }
  if (next < book.currentPage) {
    return {
      tone: 'info' as const,
      message: `This moves your progress back from page ${book.currentPage}.`,
    };
  }
  return null;
}

function ProgressForm({ book, onDone }: { book: Book; onDone: () => void }) {
  const repository = useBooksRepository();
  const [page, setPage] = useState(String(book.currentPage));
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  // Blocks a second tap in the same frame, before `saving` re-renders the button as busy.
  const submitting = useRef(false);

  const draft = validateCurrentPage(page, book.totalPages);
  const preview = draft.ok ? draft.value : book.currentPage;
  const notice = draft.ok ? changeNotice(book, draft.value) : null;

  const changePage = (text: string) => {
    setPage(text);
    setError(undefined);
  };
  const step = (delta: number) => changePage(String(clampPage(preview + delta, book.totalPages)));

  const save = async () => {
    if (submitting.current) {
      return;
    }
    if (!draft.ok) {
      setError(draft.errors);
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      if ((await repository.updateProgress(book.id, draft.value)) === null) {
        throw new Error(BOOK_ERROR_MESSAGES.missing);
      }
      notify(draft.value === book.totalPages ? 'Marked as finished' : 'Progress saved');
      onDone();
    } catch (saveError) {
      reportBooksError('update progress', saveError);
      setError(BOOK_ERROR_MESSAGES.save);
      setSaving(false);
      submitting.current = false;
    }
  };

  return (
    <FormLayout
      actions={
        <>
          <Button label="Save progress" icon="check" onPress={save} busy={saving} />
          <Button label="Cancel" variant="text" onPress={onDone} disabled={saving} />
        </>
      }
    >
      <View style={styles.heading}>
        <AppText variant="sectionTitle" numberOfLines={2}>
          {book.title}
        </AppText>
        {book.author ? (
          <AppText variant="bodySmall" tone="secondary">
            {book.author}
          </AppText>
        ) : null}
      </View>

      <ReadingProgressPanel currentPage={preview} totalPages={book.totalPages} />

      <TextField
        label="Current page"
        value={page}
        onChangeText={changePage}
        error={error}
        hint={`Enter a page from 0 to ${book.totalPages}.`}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={6}
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={save}
        editable={!saving}
      />

      <View style={styles.quickActions}>
        <IconButton
          icon="minus"
          filled
          accessibilityLabel="Previous page"
          onPress={() => step(-1)}
          disabled={saving || preview <= 0}
        />
        <IconButton
          icon="plus"
          filled
          accessibilityLabel="Next page"
          onPress={() => step(1)}
          disabled={saving || preview >= book.totalPages}
        />
        <View style={styles.finish}>
          <Button
            label="Mark as finished"
            variant="secondary"
            icon="check-all"
            onPress={() => changePage(String(book.totalPages))}
            disabled={saving || preview === book.totalPages}
          />
        </View>
      </View>

      {notice ? <InlineNotice tone={notice.tone} message={notice.message} /> : null}
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xxs },
  quickActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  finish: { flex: 1 },
});
