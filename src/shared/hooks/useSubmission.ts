import { useCallback, useRef, useState } from 'react';

interface UseSubmissionOptions {
  /** Called when the action throws. The lock is released so the user can retry. */
  onError: (error: unknown) => void;
}

/**
 * Runs one async submit at a time. A ref blocks a second tap in the same frame, before
 * `busy` re-renders the button as disabled. After success the lock stays held, because the
 * action normally navigates away and a late tap must not submit twice.
 */
export function useSubmission({ onError }: UseSubmissionOptions) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (action: () => Promise<void>) => {
      if (inFlight.current) {
        return;
      }
      inFlight.current = true;
      setBusy(true);
      try {
        await action();
      } catch (error) {
        inFlight.current = false;
        setBusy(false);
        onError(error);
      }
    },
    [onError],
  );

  return { busy, submit };
}
