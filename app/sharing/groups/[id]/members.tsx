import { useLocalSearchParams } from 'expo-router';

import { ManageMembersScreen, parseId } from '@/features/expense-sharing';

export default function ManageMembersRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ManageMembersScreen groupId={parseId(id)} />;
}
