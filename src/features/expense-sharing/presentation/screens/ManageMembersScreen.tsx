import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { notify } from '@/shared/feedback';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { isEditable, type GroupDetails } from '../../domain/models/group';
import type { PersonSummary } from '../../domain/models/person';
import { PeopleSelector } from '../components/PeopleSelector';
import { describeSharingError, SHARING_MESSAGES } from '../errors';
import { useMemberSelection } from '../hooks/useMemberSelection';
import { useGroup, usePeople } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

export function ManageMembersScreen({ groupId }: { groupId: number | null }) {
  const router = useRouter();
  const group = useGroup(groupId);
  const people = usePeople(false);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={group.state}
        onRetry={group.retry}
        loadingLabel="Loading group"
        errorMessage={SHARING_MESSAGES.loadGroup}
        notFound={{
          icon: 'account-group-outline',
          title: 'Group not found',
          message: SHARING_MESSAGES.missingGroup,
          actionLabel: 'Back to groups',
          onAction: () => router.dismissTo(sharingRoutes.groups),
        }}
      >
        {(details) => {
          if (!isEditable(details)) {
            return (
              <MessageView
                icon="archive-outline"
                title="This group is archived"
                message="Archived groups are read-only. Restore it to change its members."
                actionLabel="Back"
                onAction={router.back}
              />
            );
          }
          if (people.state.status === 'loading') {
            return <LoadingView label="Loading people" />;
          }
          if (people.state.status === 'error') {
            return (
              <MessageView
                icon="alert-circle-outline"
                tone="danger"
                title="Something went wrong"
                message={SHARING_MESSAGES.loadPeople}
                actionLabel="Try again"
                actionIcon="refresh"
                onAction={people.retry}
              />
            );
          }
          return (
            <MembersEditor key={details.id} group={details} activePeople={people.state.data} />
          );
        }}
      </RequestGate>
    </Screen>
  );
}

function MembersEditor({
  group,
  activePeople,
}: {
  group: GroupDetails;
  activePeople: PersonSummary[];
}) {
  const router = useRouter();
  const repos = useSharingRepositories();
  const [error, setError] = useState<string | null>(null);
  const { selected, added, toggle, personAdded } = useMemberSelection(
    group.members.map((member) => member.id),
  );

  // Active people, plus archived current members (shown locked so they are not lost).
  const everyone = useMemo(() => {
    const archivedMembers = group.members.filter((member) => member.isArchived);
    return [...activePeople, ...archivedMembers, ...added];
  }, [activePeople, group.members, added]);

  const onError = useCallback(
    (reason: unknown) => setError(describeSharingError('save members', reason)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  const save = () => {
    setError(null);
    void submit(async () => {
      await repos.groups.setMembers(group.id, [...selected]);
      notify('Members updated');
      router.back();
    });
  };

  const removed = group.members.filter((member) => !selected.has(member.id)).length;

  return (
    <FormLayout
      actions={
        <>
          {removed > 0 ? (
            <InlineNotice
              message={`Saving removes ${removed} ${removed === 1 ? 'person' : 'people'} from this group. They stay in your people.`}
            />
          ) : null}
          {error ? <InlineNotice tone="danger" message={error} /> : null}
          <Button label="Save members" icon="check" onPress={save} busy={busy} />
          <Button label="Cancel" variant="text" onPress={router.back} disabled={busy} />
        </>
      }
    >
      <PeopleSelector
        people={everyone}
        selected={selected}
        onToggle={toggle}
        onCreatePerson={repos.people.create}
        onPersonAdded={personAdded}
        disabled={busy}
      />
    </FormLayout>
  );
}
