import { useLocalSearchParams } from 'expo-router';

import { UpdateProgressScreen, parseBookId } from '@/features/books';

export default function UpdateProgressRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <UpdateProgressScreen bookId={parseBookId(id)} />;
}
