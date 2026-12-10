import type { Paise } from '../money';

import type { IsoDate } from './group';
import type { PersonSummary } from './person';

/** A recorded payment from one group member to another. Not a suggestion. */
export interface Settlement {
  id: number;
  groupId: number;
  fromPersonId: number;
  toPersonId: number;
  amountPaise: Paise;
  date: IsoDate;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SettlementSummary {
  id: number;
  from: PersonSummary;
  to: PersonSummary;
  amountPaise: Paise;
  date: IsoDate;
  notes: string | null;
}

export interface SettlementDetails extends SettlementSummary {
  groupId: number;
  group: { id: number; name: string; isArchived: boolean };
  createdAt: Date;
  updatedAt: Date;
}

export interface SettlementInput {
  fromPersonId: number;
  toPersonId: number;
  amountPaise: Paise;
  date: IsoDate;
  notes: string | null;
}
