import type { Paise } from '../money';
import type { Allocation, SplitMethod } from '../split';

import type { IsoDate } from './group';
import type { PersonSummary } from './person';

/**
 * An expense paid by one or more people and shared by one or more people. The expense total,
 * every contribution and every share are integer paise; contributions and shares each sum
 * exactly to the total. Balances are derived from these rows later, never stored.
 */
export interface Expense {
  id: number;
  groupId: number;
  description: string;
  amountPaise: Paise;
  /** The day it was spent, "YYYY-MM-DD". */
  date: IsoDate;
  notes: string | null;
  splitMethod: SplitMethod;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExpensePayer {
  person: PersonSummary;
  amountPaise: Paise;
}

export interface ExpenseParticipant {
  person: PersonSummary;
  /** The share of the total this person owes. */
  amountPaise: Paise;
  /** What was entered: paise (exact), basis points (percent), shares (shares), null (equal). */
  splitValue: number | null;
}

export interface ExpenseDetails extends Expense {
  group: { id: number; name: string; isArchived: boolean };
  payers: ExpensePayer[];
  participants: ExpenseParticipant[];
}

/** What lists show. `payers` is names only, enough for "Paid by Asha and 1 other". */
export interface ExpenseSummary {
  id: number;
  description: string;
  amountPaise: Paise;
  date: IsoDate;
  payers: Pick<PersonSummary, 'id' | 'name' | 'isSelf'>[];
}

/** A fully validated expense, ready to persist. */
export interface ExpenseInput {
  description: string;
  amountPaise: Paise;
  date: IsoDate;
  notes: string | null;
  splitMethod: SplitMethod;
  payers: Allocation[];
  participants: (Allocation & { splitValue: number | null })[];
}

/** "Paid by you", "Paid by Rahul", "Paid by you and Rahul", "Paid by Rahul and 2 others". */
export function payerSummary(payers: readonly Pick<PersonSummary, 'name' | 'isSelf'>[]): string {
  const names = payers.map((payer) => (payer.isSelf ? 'you' : payer.name));
  if (names.length === 0) {
    return 'No payer';
  }
  if (names.length === 1) {
    return `Paid by ${names[0]}`;
  }
  if (names.length === 2) {
    return `Paid by ${names[0]} and ${names[1]}`;
  }
  const others = names.length - 1;
  return `Paid by ${names[0]} and ${others} others`;
}
