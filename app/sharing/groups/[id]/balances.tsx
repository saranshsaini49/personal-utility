import { useLocalSearchParams } from 'expo-router';

import { GroupBalancesScreen, parseId } from '@/features/expense-sharing';

export default function GroupBalancesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupBalancesScreen groupId={parseId(id)} />;
}
