import { SharingError, type SharingErrorCode } from '../domain/errors';

const TRIGGER_CODES: readonly SharingErrorCode[] = [
  'person-archived',
  'group-archived',
  'self-protected',
  'not-a-member',
  'member-has-expenses',
];

/**
 * Turns a SQLite constraint or trigger failure into a SharingError with a stable code.
 * Anything unrecognized is rethrown unchanged so real failures are not hidden.
 */
export function translateDbError(error: unknown): never {
  const message = errorMessage(error);

  if (message.includes('UNIQUE constraint failed: people.name_key')) {
    throw new SharingError('duplicate-name');
  }
  if (message.includes('UNIQUE constraint failed: people.is_self')) {
    throw new SharingError('self-exists');
  }
  if (message.includes('shared_settlements_distinct_people')) {
    throw new SharingError('same-person');
  }
  if (message.includes('people_self_not_archived')) {
    throw new SharingError('self-protected');
  }
  for (const code of TRIGGER_CODES) {
    if (message.includes(`sharing:${code}`)) {
      throw new SharingError(code);
    }
  }
  throw error;
}

/**
 * Reads `message` structurally rather than with `instanceof Error`: SQLite errors come from a
 * native module and can be created in another JS realm (e.g. a different Jest sandbox), where
 * `instanceof Error` is false even though the error is real.
 */
function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as { message: unknown };
    return typeof message === 'string' ? message : '';
  }
  return '';
}

/** Runs `action`, translating database rule violations into SharingErrors. */
export function withDbRules<T>(action: () => T): T {
  try {
    return action();
  } catch (error) {
    if (error instanceof SharingError) {
      throw error;
    }
    return translateDbError(error);
  }
}

export { containsPattern } from '@/shared/search';
