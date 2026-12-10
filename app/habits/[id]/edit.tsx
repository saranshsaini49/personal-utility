import { useLocalSearchParams } from 'expo-router';

import { EditHabitScreen, parseHabitId } from '@/features/habits';

export default function EditHabitRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditHabitScreen habitId={parseHabitId(id)} />;
}
