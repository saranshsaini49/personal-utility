import { useLocalSearchParams } from 'expo-router';

import { GroupDetailsScreen, parseId } from '@/features/expense-sharing';

export default function GroupDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupDetailsScreen groupId={parseId(id)} />;
}
