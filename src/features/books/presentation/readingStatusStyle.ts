import type { ColorPalette } from '@/core/theme';
import type { BadgeTone } from '@/shared/components/Badge';
import type { IconName } from '@/shared/components/Icon';

import type { ReadingStatus } from '../domain/models/book';

interface StatusStyle {
  tone: BadgeTone;
  icon: IconName;
  /** Fill color of progress bars for this status. */
  progressColor: keyof ColorPalette;
}

/** How each reading status looks. Labels live in the domain (READING_STATUS_LABELS). */
export const READING_STATUS_STYLE: Record<ReadingStatus, StatusStyle> = {
  'not-started': { tone: 'neutral', icon: 'book-outline', progressColor: 'primary' },
  reading: { tone: 'brand', icon: 'book-open-page-variant-outline', progressColor: 'primary' },
  completed: { tone: 'success', icon: 'check-circle-outline', progressColor: 'success' },
};
