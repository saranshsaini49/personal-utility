import { TrackerError, type TrackerErrorCode } from '../domain/errors';

/**
 * Reads `message` structurally rather than with `instanceof Error`: SQLite errors come from a
 * native module and can be created in another JS realm, where `instanceof Error` is false.
 */
function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as { message: unknown };
    return typeof message === 'string' ? message : '';
  }
  return '';
}

/**
 * Runs a synchronous write, turning SQLite constraint failures into TrackerErrors with a stable
 * code. The repositories check these rules first; this is the backstop if a check is missed.
 * `foreignKeyCode` names what a foreign-key failure means for this write.
 * Anything unrecognized is rethrown unchanged so real failures are never hidden.
 */
export function withDbRules<T>(action: () => T, foreignKeyCode?: TrackerErrorCode): T {
  try {
    return action();
  } catch (error) {
    if (error instanceof TrackerError) {
      throw error;
    }
    const message = errorMessage(error);
    if (message.includes('UNIQUE constraint failed: tracker_categories.')) {
      throw new TrackerError('duplicate-name');
    }
    if (message.includes('UNIQUE constraint failed: tracker_budgets.')) {
      throw new TrackerError('duplicate-budget');
    }
    if (foreignKeyCode && message.includes('FOREIGN KEY constraint failed')) {
      throw new TrackerError(foreignKeyCode);
    }
    throw error;
  }
}
