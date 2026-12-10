import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { canArchive, type Person } from '../../domain/models/person';
import { PersonForm } from '../components/PersonForm';
import { describeSharingError, SHARING_MESSAGES } from '../errors';
import { usePerson } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

export function AddPersonScreen() {
  const router = useRouter();
  const { people } = useSharingRepositories();

  const save = async (name: string) => {
    await people.create(name);
    notify(`${name} added`);
    router.back();
  };

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <PersonForm
        initialName=""
        onSave={save}
        onCancel={router.back}
        submitLabel="Save person"
        hint="Names must be unique. Add an initial to tell two people apart, e.g. Rahul K."
      />
    </Screen>
  );
}

export function EditPersonScreen({ personId }: { personId: number | null }) {
  const router = useRouter();
  const { state, retry } = usePerson(personId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading person"
        errorMessage={SHARING_MESSAGES.loadPeople}
        notFound={{
          icon: 'account-off-outline',
          title: 'Person not found',
          message: SHARING_MESSAGES.missingPerson,
          actionLabel: 'Back to people',
          onAction: () => router.dismissTo(sharingRoutes.people),
        }}
      >
        {(person) => <EditPerson key={person.id} person={person} onChanged={retry} />}
      </RequestGate>
    </Screen>
  );
}

function EditPerson({ person, onChanged }: { person: Person; onChanged: () => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { people } = useSharingRepositories();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rename = async (name: string) => {
    await people.rename(person.id, name);
    notify('Name saved');
    router.back();
  };

  const setArchived = async (archived: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await people.setArchived(person.id, archived);
      notify(archived ? `${person.name} archived` : `${person.name} restored`);
      if (archived) {
        router.back();
      } else {
        onChanged();
      }
    } catch (reason) {
      setError(describeSharingError('archive person', reason));
    } finally {
      setBusy(false);
    }
  };

  const confirmArchive = async () => {
    const groupCount = await people.activeGroupCount(person.id).catch(() => 0);
    const groupsNote =
      groupCount > 0
        ? ` They stay in their ${groupCount === 1 ? 'group' : `${groupCount} groups`}, but can't be added to new ones.`
        : " They can't be added to new groups.";
    confirmDestructive({
      title: `Archive ${person.name}?`,
      message: `${person.name} will be hidden from your people.${groupsNote} You can restore them at any time.`,
      confirmLabel: 'Archive',
      onConfirm: () => void setArchived(true),
    });
  };

  if (person.isArchived) {
    return (
      <View style={styles.archived}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {person.name}
        </AppText>
        <InlineNotice message="Archived. They stay in their existing groups but can't be added to new ones. Restore them to rename or add them again." />
        {error ? <InlineNotice tone="danger" message={error} /> : null}
        <Button
          label="Restore person"
          icon="archive-arrow-up-outline"
          onPress={() => void setArchived(false)}
          busy={busy}
        />
      </View>
    );
  }

  return (
    <PersonForm
      initialName={person.name}
      onSave={rename}
      onCancel={router.back}
      submitLabel="Save name"
      label={person.isSelf ? 'Your name' : 'Name'}
      hint={
        person.isSelf
          ? 'This is you. Changing your name keeps all your groups.'
          : 'Renaming keeps this person in all their groups.'
      }
      footer={
        canArchive(person) ? (
          <View style={[styles.manage, { borderTopColor: colors.divider }]}>
            {error ? <InlineNotice tone="danger" message={error} /> : null}
            <Button
              label="Archive person"
              variant="destructive"
              icon="archive-outline"
              onPress={() => void confirmArchive()}
              busy={busy}
              accessibilityHint="Asks for confirmation before archiving"
            />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  archived: { padding: spacing.xl, gap: spacing.lg },
  manage: {
    borderTopWidth: borderWidth.hairline,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
});
