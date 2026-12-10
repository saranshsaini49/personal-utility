import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { notify } from '@/shared/feedback';

import { useBooksRepository } from '../../data/useBooksRepository';
import type { BookUpdateInput } from '../../domain/models/book';
import { toBookFormValues, validateBookUpdate } from '../../domain/validation/bookValidation';
import { BookForm } from '../components/BookForm';
import { BookGate } from '../components/BookGate';
import { BOOK_ERROR_MESSAGES } from '../errors';
import { useBook } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

export function EditBookScreen({ bookId }: { bookId: number | null }) {
  const router = useRouter();
  const repository = useBooksRepository();
  const { state, retry } = useBook(bookId);

  const save = useCallback(
    async (input: BookUpdateInput) => {
      if (bookId === null || (await repository.update(bookId, input)) === null) {
        throw new Error(BOOK_ERROR_MESSAGES.missing);
      }
      notify('Changes saved');
      router.back();
    },
    [bookId, repository, router],
  );

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <BookGate
        state={state}
        onRetry={retry}
        onMissing={() => router.dismissTo(bookRoutes.library)}
      >
        {(book) => (
          <BookForm
            // Remount if a different book loads, so the form never shows stale values.
            key={book.id}
            initialValues={toBookFormValues(book)}
            validate={validateBookUpdate}
            onSave={save}
            onCancel={router.back}
            submitLabel="Save changes"
            showCurrentPage
          />
        )}
      </BookGate>
    </Screen>
  );
}
