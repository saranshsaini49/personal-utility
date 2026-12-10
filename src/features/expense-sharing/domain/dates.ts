import { formatDate, fromIsoDate } from '@/shared/dates';

import type { IsoDate } from './models/group';

// Generic calendar-day helpers live in @/shared/dates so other features can use them.
export { formatDate, fromIsoDate, isIsoDate, toIsoDate } from '@/shared/dates';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Compact range: "12 – 18 Mar 2026", "28 Feb – 3 Mar 2026", "From 12 Mar 2026".
 * Returns null when neither date is set.
 */
export function formatDateRange(start: IsoDate | null, end: IsoDate | null): string | null {
  if (start && end) {
    const [a, b] = [fromIsoDate(start), fromIsoDate(end)];
    if (start === end) {
      return formatDate(start);
    }
    if (a.getFullYear() !== b.getFullYear()) {
      return `${formatDate(start)} – ${formatDate(end)}`;
    }
    const startPart =
      a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${MONTHS[a.getMonth()]}`;
    return `${startPart} – ${formatDate(end)}`;
  }
  if (start) {
    return `From ${formatDate(start)}`;
  }
  if (end) {
    return `Until ${formatDate(end)}`;
  }
  return null;
}
