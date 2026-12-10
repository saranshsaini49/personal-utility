import { normalizeName } from '@/shared/names';

/**
 * A reusable participant. The same person can belong to many groups. People are never
 * deleted: archiving hides them from new selections while keeping their identity, so
 * future expense history can always refer to them.
 */
export interface Person {
  id: number;
  name: string;
  /** The owner of this device. Exactly one person is self once setup is complete. */
  isSelf: boolean;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type PersonSummary = Pick<Person, 'id' | 'name' | 'isSelf' | 'isArchived'>;

// Name normalization is shared, so every feature detects duplicate names the same way.
export { nameKey, normalizeName } from '@/shared/names';

/** Up to two initials for an avatar: "Rahul Kumar" -> "RK", "Asha" -> "A". */
export function initials(name: string): string {
  const words = normalizeName(name).split(' ').filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1);
  return letters.map((word) => Array.from(word!)[0]!.toUpperCase()).join('');
}

/** Self is listed first, then everyone else alphabetically. */
export function compareForDisplay(a: PersonSummary, b: PersonSummary): number {
  if (a.isSelf !== b.isSelf) {
    return a.isSelf ? -1 : 1;
  }
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

/** The label shown for a person: the self participant reads as "You". */
export function displayName(person: Pick<Person, 'name' | 'isSelf'>): string {
  return person.isSelf ? `${person.name} (you)` : person.name;
}

/** Only active people can be added to groups. */
export function canJoinGroups(person: Pick<Person, 'isArchived'>): boolean {
  return !person.isArchived;
}

/** The self participant represents the device owner and can never be archived. */
export function canArchive(person: Pick<Person, 'isSelf' | 'isArchived'>): boolean {
  return !person.isSelf && !person.isArchived;
}
