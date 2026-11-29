import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { Screen } from '@/shared/components/Screen';

import { useBooksRepository } from '../../data/useBooksRepository';
import type { NewBookInput } from '../../domain/models/book';
import { EMPTY_BOOK_FORM, validateNewBook } from '../../domain/validation/bookValidation';
import { BookForm } from '../components/BookForm';
import { bookRoutes } from '../routes';

export function AddBookScreen() {
  const router = useRouter();
  const repository = useBooksRepository();

  const save = useCallback(
    async (input: NewBookInput) => {
      const book = await repository.create(input);
      // Replace the form so Back from the new book returns to the library, not the form.
      router.replace(bookRoutes.details(book.id));
    },
    [repository, router],
  );

  return (
    <Screen edges={['left', 'right', 'bottom']} padded={false}>
      <BookForm
        initialValues={EMPTY_BOOK_FORM}
        validate={validateNewBook}
        onSave={save}
        onCancel={router.back}
        submitLabel="Save book"
      />
    </Screen>
  );
}
