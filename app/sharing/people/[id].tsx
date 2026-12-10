import { useLocalSearchParams } from 'expo-router';

import { EditPersonScreen, parseId } from '@/features/expense-sharing';

export default function EditPersonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditPersonScreen personId={parseId(id)} />;
}
