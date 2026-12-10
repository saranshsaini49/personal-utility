import { memo, type ReactNode } from 'react';

import { Avatar } from '@/shared/components/Avatar';
import { Badge } from '@/shared/components/Badge';
import { ListRow } from '@/shared/components/ListRow';

import { initials, type PersonSummary } from '../../domain/models/person';

interface PersonRowProps {
  person: PersonSummary;
  subtitle?: string;
  onPress?: () => void;
  /** Replaces the default "You" / "Archived" badge. */
  trailing?: ReactNode;
  disabled?: boolean;
  checked?: boolean;
  accessibilityHint?: string;
}

export function PersonBadge({ person }: { person: PersonSummary }) {
  if (person.isSelf) {
    return <Badge label="You" tone="brand" />;
  }
  if (person.isArchived) {
    return <Badge label="Archived" tone="neutral" icon="archive-outline" />;
  }
  return null;
}

/** A person with their initials avatar. Self reads as "You" and archived people are marked. */
export const PersonRow = memo(function PersonRow({
  person,
  subtitle,
  onPress,
  trailing,
  disabled,
  checked,
  accessibilityHint,
}: PersonRowProps) {
  const status = person.isSelf ? 'you' : person.isArchived ? 'archived' : null;
  const label = [person.name, status, subtitle].filter(Boolean).join(', ');

  return (
    <ListRow
      title={person.name}
      subtitle={subtitle}
      leading={<Avatar initials={initials(person.name)} colorSeed={person.id} />}
      trailing={trailing ?? <PersonBadge person={person} />}
      onPress={onPress}
      disabled={disabled}
      checked={checked}
      accessibilityRole={checked === undefined ? undefined : 'checkbox'}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
    />
  );
});
