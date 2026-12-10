import { Badge } from '@/shared/components/Badge';

import { READING_STATUS_LABELS, type ReadingStatus } from '../../domain/models/book';
import { READING_STATUS_STYLE } from '../readingStatusStyle';

export function ReadingStatusBadge({ status }: { status: ReadingStatus }) {
  const { tone, icon } = READING_STATUS_STYLE[status];
  return <Badge label={READING_STATUS_LABELS[status]} tone={tone} icon={icon} />;
}
