import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { reportDevError } from '../feedback';

export type RequestState<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error' };

/**
 * Runs `request` whenever the screen gains focus and whenever `request` changes, so data
 * edited on another screen is shown fresh on return. Only the latest request's result is
 * applied, so a slow earlier search can never overwrite a newer one.
 * Previous data stays visible while a refresh is in flight.
 */
export function useLatestRequest<T>(request: () => Promise<T>, context: string) {
  const [state, setState] = useState<RequestState<T>>({ status: 'loading' });
  const latest = useRef(0);

  const run = useCallback(async () => {
    const id = ++latest.current;
    try {
      const data = await request();
      if (id === latest.current) {
        setState({ status: 'ready', data });
      }
    } catch (error) {
      reportDevError(context, error);
      if (id === latest.current) {
        setState({ status: 'error' });
      }
    }
  }, [request, context]);

  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    void run();
  }, [run]);

  /** Re-runs the request but keeps showing the current data until the new result arrives. */
  const refresh = run;

  return { state, retry, refresh };
}
