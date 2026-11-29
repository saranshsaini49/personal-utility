import type { ReactNode } from 'react';

import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';

import type { Book } from '../../domain/models/book';
import { BOOK_ERROR_MESSAGES } from '../errors';
import type { RequestState } from '../hooks/useLatestRequest';

interface BookGateProps {
  state: RequestState<Book | null>;
  onRetry: () => void;
  onMissing: () => void;
  children: (book: Book) => ReactNode;
}

/** Shows loading, error and "not found" states, and renders children only with a loaded book. */
export function BookGate({ state, onRetry, onMissing, children }: BookGateProps) {
  if (state.status === 'loading') {
    return <LoadingView label="Loading book" />;
  }
  if (state.status === 'error') {
    return (
      <MessageView
        title="Something went wrong"
        message={BOOK_ERROR_MESSAGES.load}
        actionLabel="Try again"
        onAction={onRetry}
      />
    );
  }
  if (state.data === null) {
    return (
      <MessageView
        title="Book not found"
        message={BOOK_ERROR_MESSAGES.missing}
        actionLabel="Back to books"
        onAction={onMissing}
      />
    );
  }
  return <>{children(state.data)}</>;
}
