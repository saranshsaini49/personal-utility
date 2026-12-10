import type { ReactNode } from 'react';

import { RequestGate } from '@/shared/components/RequestGate';
import type { RequestState } from '@/shared/hooks/useLatestRequest';

import type { Book } from '../../domain/models/book';
import { BOOK_ERROR_MESSAGES } from '../errors';

interface BookGateProps {
  state: RequestState<Book | null>;
  onRetry: () => void;
  onMissing: () => void;
  children: (book: Book) => ReactNode;
}

/** Shows loading, error and "not found" states, and renders children only with a loaded book. */
export function BookGate({ state, onRetry, onMissing, children }: BookGateProps) {
  return (
    <RequestGate
      state={state}
      onRetry={onRetry}
      loadingLabel="Loading book"
      errorMessage={BOOK_ERROR_MESSAGES.load}
      notFound={{
        icon: 'book-remove-outline',
        title: 'Book not found',
        message: BOOK_ERROR_MESSAGES.missing,
        actionLabel: 'Back to books',
        onAction: onMissing,
      }}
    >
      {children}
    </RequestGate>
  );
}
