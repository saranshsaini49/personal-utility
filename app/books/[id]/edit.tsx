import { useLocalSearchParams } from 'expo-router';

import { EditBookScreen, parseBookId } from '@/features/books';

export default function EditBookRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditBookScreen bookId={parseBookId(id)} />;
}
