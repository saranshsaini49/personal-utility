import { useLocalSearchParams } from 'expo-router';

import { BookDetailsScreen, parseBookId } from '@/features/books';

export default function BookDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BookDetailsScreen bookId={parseBookId(id)} />;
}
