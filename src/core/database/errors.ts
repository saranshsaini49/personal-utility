export type DatabaseInitializationStage = 'open' | 'configure' | 'migrate' | 'verify' | 'unknown';

/**
 * Raised when the database cannot be opened, configured, migrated or verified.
 *
 * `message` is fixed and safe to show to a user. Technical detail lives in
 * `diagnostics` (and `cause`) and must only be surfaced in development builds.
 * Diagnostics never contain row data: only stage names, counts and table names.
 */
export class DatabaseInitializationError extends Error {
  readonly stage: DatabaseInitializationStage;
  readonly diagnostics: string;

  constructor(stage: DatabaseInitializationStage, cause?: unknown) {
    super('The local database could not be prepared.', { cause });
    this.name = 'DatabaseInitializationError';
    this.stage = stage;
    this.diagnostics = `${stage}: ${describeCause(cause)}`;
  }
}

/** Returns the error unchanged if it is already a DatabaseInitializationError. */
export function toInitializationError(
  stage: DatabaseInitializationStage,
  error: unknown,
): DatabaseInitializationError {
  return error instanceof DatabaseInitializationError
    ? error
    : new DatabaseInitializationError(stage, error);
}

function describeCause(cause: unknown): string {
  if (cause instanceof Error) {
    return cause.message;
  }
  return typeof cause === 'string' ? cause : 'no further detail';
}
