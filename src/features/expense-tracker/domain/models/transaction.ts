import type { IsoDate } from '@/shared/dates';
import type { Paise } from '@/shared/money';

import type { Category, TransactionType } from './category';

export interface TransactionInput {
  type: TransactionType;
  amountPaise: Paise;
  title: string;
  categoryId: number;
  /** Local calendar day the money moved. Decides which month it counts in. */
  date: IsoDate;
  notes: string | null;
}

/** One row of a history list: only what the list shows. */
export interface TransactionSummary {
  id: number;
  type: TransactionType;
  amountPaise: Paise;
  title: string;
  date: IsoDate;
  category: Pick<Category, 'id' | 'name' | 'isArchived'>;
}

export interface TransactionDetails extends TransactionSummary {
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** History filters. Every field is optional; an empty object matches everything. */
export interface TransactionFilters {
  /** Matches anywhere in the title, case-insensitively. */
  search?: string;
  type?: TransactionType;
  categoryId?: number;
  /** Inclusive local-day range. */
  from?: IsoDate;
  to?: IsoDate;
}

export interface TransactionPage {
  items: TransactionSummary[];
  /** True when more rows match than were returned. */
  hasMore: boolean;
}
