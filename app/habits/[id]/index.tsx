import { useLocalSearchParams } from 'expo-router';

import { HabitDetailScreen, parseHabitId } from '@/features/habits';

export default function HabitDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitDetailScreen habitId={parseHabitId(id)} />;
}
