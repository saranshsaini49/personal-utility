import { reportDevError } from '@/shared/feedback';

import { isSharingError, type SharingErrorCode } from '../domain/errors';

export const SHARING_MESSAGES = {
  loadPeople: 'People could not be loaded.',
  loadGroups: 'Groups could not be loaded.',
  loadGroup: 'This group could not be loaded.',
  missingGroup: 'This group no longer exists.',
  missingPerson: 'This person no longer exists.',
  save: 'Could not save. Nothing was changed, so please try again.',
  loadExpenses: 'Expenses could not be loaded.',
  loadBalances: 'Balances could not be loaded.',
  loadSettlements: 'Payments could not be loaded.',
  loadSettlement: 'This payment could not be loaded.',
  missingSettlement: 'This payment no longer exists. It may have been deleted.',
  deleteSettlement: 'The payment could not be deleted. Please try again.',
  loadExpense: 'This expense could not be loaded.',
  missingExpense: 'This expense no longer exists. It may have been deleted.',
  deleteExpense: 'The expense could not be deleted. Please try again.',
} as const;

const CODE_MESSAGES: Record<SharingErrorCode, string> = {
  'duplicate-name':
    'Someone with this name already exists. If they are archived, restore them from People › Archived.',
  'self-exists': 'You are already set up.',
  'self-missing': 'Set up your name in Expense Sharing first.',
  'self-protected': 'You are part of every group and cannot be archived or removed.',
  'person-archived': 'Someone you picked has been archived. Go back and choose again.',
  'group-archived': 'This group is archived, so it cannot be changed.',
  'not-found': 'This no longer exists. It may have been changed elsewhere.',
  'not-a-member': 'Everyone on an expense must be a member of the group.',
  'member-has-expenses':
    'Someone you removed is on an expense or payment in this group. Edit or delete those first.',
  unbalanced: 'The amounts no longer add up to the total. Check them and try again.',
  'same-person': 'Someone cannot pay themselves. Choose two different people.',
};

/** A user-facing message for a failed write. Raw SQLite text is never shown. */
export function sharingErrorMessage(error: unknown): string {
  return isSharingError(error) ? CODE_MESSAGES[error.code] : SHARING_MESSAGES.save;
}

/** Logs (development only) and returns the message to show. */
export function describeSharingError(context: string, error: unknown): string {
  if (!isSharingError(error)) {
    reportDevError(`sharing: ${context}`, error);
  }
  return sharingErrorMessage(error);
}
