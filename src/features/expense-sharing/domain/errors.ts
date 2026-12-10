/**
 * Business-rule failures raised by the repositories. Screens map the code to a message;
 * the codes, not SQLite text, are the contract.
 */
export type SharingErrorCode =
  | 'duplicate-name'
  | 'self-exists'
  | 'self-missing'
  | 'self-protected'
  | 'person-archived'
  | 'group-archived'
  | 'not-found'
  | 'not-a-member'
  | 'member-has-expenses'
  | 'unbalanced'
  | 'same-person';

export class SharingError extends Error {
  readonly code: SharingErrorCode;

  constructor(code: SharingErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'SharingError';
    this.code = code;
  }
}

export function isSharingError(error: unknown, code?: SharingErrorCode): error is SharingError {
  return error instanceof SharingError && (code === undefined || error.code === code);
}
