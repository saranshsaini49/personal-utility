import type { ReactNode } from 'react';

import type { RequestState } from '../hooks/useLatestRequest';

import type { IconName } from './Icon';
import { LoadingView } from './LoadingView';
import { MessageView } from './MessageView';

interface NotFound {
  title: string;
  message: string;
  icon: IconName;
  actionLabel: string;
  onAction: () => void;
}

interface RequestGateProps<T> {
  state: RequestState<T | null>;
  onRetry: () => void;
  loadingLabel: string;
  errorMessage: string;
  /** Shown when the request succeeded but returned null (deleted, or a bad route id). */
  notFound: NotFound;
  children: (data: T) => ReactNode;
}

/** Shows loading, error-with-retry and not-found states; renders children only with data. */
export function RequestGate<T>({
  state,
  onRetry,
  loadingLabel,
  errorMessage,
  notFound,
  children,
}: RequestGateProps<T>) {
  if (state.status === 'loading') {
    return <LoadingView label={loadingLabel} />;
  }
  if (state.status === 'error') {
    return (
      <MessageView
        icon="alert-circle-outline"
        tone="danger"
        title="Something went wrong"
        message={errorMessage}
        actionLabel="Try again"
        actionIcon="refresh"
        onAction={onRetry}
      />
    );
  }
  if (state.data === null) {
    return <MessageView {...notFound} />;
  }
  return <>{children(state.data)}</>;
}
