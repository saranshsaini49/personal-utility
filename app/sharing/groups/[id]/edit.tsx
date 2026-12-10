import { useLocalSearchParams } from 'expo-router';

import { EditGroupScreen, parseId } from '@/features/expense-sharing';

export default function EditGroupRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditGroupScreen groupId={parseId(id)} />;
}
