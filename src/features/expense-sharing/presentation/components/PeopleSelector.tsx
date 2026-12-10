import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { Checkmark } from '@/shared/components/Checkmark';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { SearchField } from '@/shared/components/SearchField';
import { TextField } from '@/shared/components/TextField';

import { isSharingError } from '../../domain/errors';
import { compareForDisplay, nameKey, type PersonSummary } from '../../domain/models/person';
import { SHARING_LIMITS, validatePersonName } from '../../domain/validation/sharingValidation';
import { describeSharingError } from '../errors';

import { PersonRow } from './PersonRow';

/** Show a filter once the list is long enough that scanning it is slow. */
const SEARCH_THRESHOLD = 8;

interface PeopleSelectorProps {
  /** Everyone who can be shown: active people, plus any archived current members. */
  people: readonly PersonSummary[];
  selected: ReadonlySet<number>;
  onToggle: (id: number) => void;
  /** Creates a person and returns them. Throws SharingError('duplicate-name') on a clash. */
  onCreatePerson: (name: string) => Promise<PersonSummary>;
  /** Called with a newly created (or matched) person so the parent can add and select them. */
  onPersonAdded: (person: PersonSummary) => void;
  disabled?: boolean;
}

function selectionSummary(people: readonly PersonSummary[], selected: ReadonlySet<number>) {
  const others = people.filter((person) => selected.has(person.id) && !person.isSelf).length;
  if (others === 0) {
    return 'Just you so far';
  }
  return `You and ${others} ${others === 1 ? 'other' : 'others'}`;
}

/**
 * Pick group members from existing people, or add someone new without leaving the flow.
 * Self is always included and locked. Archived people can't be selected; an archived person
 * who is already a member stays, locked, until restored in People.
 */
export function PeopleSelector({
  people,
  selected,
  onToggle,
  onCreatePerson,
  onPersonAdded,
  disabled = false,
}: PeopleSelectorProps) {
  const { colors } = useTheme();
  const [filter, setFilter] = useState('');
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | undefined>();
  const [addNotice, setAddNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const visible = useMemo(() => {
    const key = nameKey(filter);
    return [...people]
      .filter((person) => !key || nameKey(person.name).includes(key))
      .sort(compareForDisplay);
  }, [people, filter]);

  const addPerson = async () => {
    if (adding) {
      return;
    }
    setAddNotice(null);
    const result = validatePersonName(newName);
    if (!result.ok) {
      setAddError(result.errors.name);
      return;
    }
    const existing = people.find((person) => nameKey(person.name) === nameKey(result.value));
    if (existing && !existing.isArchived) {
      if (!selected.has(existing.id)) {
        onToggle(existing.id);
      }
      setNewName('');
      setAddNotice(`${existing.name} is already in your people, so they were selected.`);
      return;
    }
    setAdding(true);
    try {
      const person = await onCreatePerson(result.value);
      onPersonAdded(person);
      setNewName('');
      setAddError(undefined);
    } catch (error) {
      setAddError(
        isSharingError(error, 'duplicate-name')
          ? 'An archived person has this name. Restore them from People › Archived to add them.'
          : describeSharingError('add person inline', error),
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <AppText variant="sectionTitle">Members</AppText>
        <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite">
          {selectionSummary(people, selected)}
        </AppText>
      </View>

      {people.length > SEARCH_THRESHOLD ? (
        <SearchField
          accessibilityLabel="Filter people"
          placeholder="Filter people"
          value={filter}
          onChangeText={setFilter}
        />
      ) : null}

      <View style={[styles.list, { borderColor: colors.divider }]}>
        {visible.map((person) => {
          const locked = person.isSelf || person.isArchived;
          const checked = selected.has(person.id);
          return (
            <PersonRow
              key={person.id}
              person={person}
              subtitle={
                person.isSelf
                  ? 'Always included'
                  : person.isArchived
                    ? 'Archived, stays in this group'
                    : undefined
              }
              checked={checked}
              disabled={disabled || locked}
              onPress={() => onToggle(person.id)}
              trailing={<Checkmark checked={checked} disabled={locked} />}
            />
          );
        })}
        {visible.length === 0 ? (
          <AppText variant="bodySmall" tone="muted" style={styles.empty}>
            {`No one matches "${filter.trim()}".`}
          </AppText>
        ) : null}
      </View>

      <View style={styles.add}>
        <TextField
          label="Add someone new"
          value={newName}
          onChangeText={(text) => {
            setNewName(text);
            setAddError(undefined);
          }}
          error={addError}
          placeholder="Their name"
          maxLength={SHARING_LIMITS.personNameMaxLength}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={addPerson}
          editable={!disabled && !adding}
        />
        <Button
          label="Add and select"
          variant="secondary"
          icon="account-plus-outline"
          onPress={addPerson}
          busy={adding}
          disabled={disabled || newName.trim().length === 0}
        />
        {addNotice ? <InlineNotice tone="success" message={addNotice} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  header: { gap: spacing.xxs },
  list: { borderTopWidth: borderWidth.hairline, borderBottomWidth: borderWidth.hairline },
  empty: { paddingVertical: spacing.lg },
  add: { gap: spacing.sm, marginTop: spacing.sm },
});
