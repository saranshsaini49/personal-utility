import type { PersonSummary } from './person';

/** Calendar dates are stored as "YYYY-MM-DD" strings: a day, with no time or time zone. */
export type IsoDate = string;

export interface Group {
  id: number;
  name: string;
  description: string | null;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** What group lists show. `memberCount` is computed by the query, never stored. */
export type GroupSummary = Pick<Group, 'id' | 'name' | 'startDate' | 'endDate' | 'isArchived'> & {
  memberCount: number;
};

export interface GroupDetails extends Group {
  /** Ordered for display: self first, then by name. Includes archived people. */
  members: PersonSummary[];
}

export interface GroupInput {
  name: string;
  description: string | null;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
}

/** Archived groups are read-only: no edits and no membership changes. */
export function isEditable(group: Pick<Group, 'isArchived'>): boolean {
  return !group.isArchived;
}
