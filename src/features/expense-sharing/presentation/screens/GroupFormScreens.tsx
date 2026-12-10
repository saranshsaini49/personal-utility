import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { isEditable, type GroupDetails, type GroupInput } from '../../domain/models/group';
import type { PersonSummary } from '../../domain/models/person';
import { EMPTY_GROUP_FORM } from '../../domain/validation/sharingValidation';
import { GroupForm } from '../components/GroupForm';
import { PeopleSelector } from '../components/PeopleSelector';
import { SHARING_MESSAGES } from '../errors';
import { useMemberSelection } from '../hooks/useMemberSelection';
import { useGroup, usePeople, useSelf } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

export function CreateGroupScreen() {
  const router = useRouter();
  const self = useSelf();
  const people = usePeople(false);

  if (self.state.status === 'loading' || people.state.status === 'loading') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <LoadingView label="Loading people" />
      </Screen>
    );
  }
  if (self.state.status === 'error' || people.state.status === 'error') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={SHARING_MESSAGES.loadPeople}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={() => {
            self.retry();
            people.retry();
          }}
        />
      </Screen>
    );
  }
  if (self.state.data === null) {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <MessageView
          icon="account-outline"
          title="Set up your name first"
          message="Expense Sharing needs to know who you are before you create a group."
          actionLabel="Set up"
          onAction={() => router.replace(sharingRoutes.home)}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <CreateGroupForm selfId={self.state.data.id} people={people.state.data} />
    </Screen>
  );
}

function CreateGroupForm({ selfId, people }: { selfId: number; people: PersonSummary[] }) {
  const router = useRouter();
  const repos = useSharingRepositories();
  const { selected, added, toggle, personAdded } = useMemberSelection([selfId]);
  const everyone = useMemo(() => [...people, ...added], [people, added]);

  const save = async (input: GroupInput) => {
    const group = await repos.groups.create(input, [...selected]);
    notify('Group created');
    // Replace the form so Back from the new group returns to where the user started.
    router.replace(sharingRoutes.group(group.id));
  };

  return (
    <GroupForm
      initialValues={EMPTY_GROUP_FORM}
      onSave={save}
      onCancel={router.back}
      submitLabel="Create group"
    >
      <PeopleSelector
        people={everyone}
        selected={selected}
        onToggle={toggle}
        onCreatePerson={repos.people.create}
        onPersonAdded={personAdded}
      />
    </GroupForm>
  );
}

export function EditGroupScreen({ groupId }: { groupId: number | null }) {
  const router = useRouter();
  const { state, retry } = useGroup(groupId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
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
        {(group) => <EditGroupForm key={group.id} group={group} />}
      </RequestGate>
    </Screen>
  );
}

function EditGroupForm({ group }: { group: GroupDetails }) {
  const router = useRouter();
  const { groups } = useSharingRepositories();

  if (!isEditable(group)) {
    return (
      <MessageView
        icon="archive-outline"
        title="This group is archived"
        message="Archived groups are read-only. Restore it from the group screen to edit it."
        actionLabel="Back"
        onAction={router.back}
      />
    );
  }

  const save = async (input: GroupInput) => {
    await groups.update(group.id, input);
    notify('Group saved');
    router.back();
  };

  return (
    <GroupForm
      initialValues={{
        name: group.name,
        description: group.description ?? '',
        startDate: group.startDate,
        endDate: group.endDate,
      }}
      onSave={save}
      onCancel={router.back}
      submitLabel="Save changes"
    />
  );
}
