import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/components/Button';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { Screen } from '@/shared/components/Screen';

import type { BookSummary } from '../../domain/models/book';
import { BookListItem } from '../components/BookListItem';
import { BOOK_ERROR_MESSAGES } from '../errors';
import { useBookList } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

const keyExtractor = (book: BookSummary) => String(book.id);

export function BooksLibraryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const { state, retry } = useBookList(search);

  const openBook = useCallback((id: number) => router.push(bookRoutes.details(id)), [router]);
  const addBook = useCallback(() => router.push(bookRoutes.add), [router]);
  const renderItem = useCallback(
    ({ item }: { item: BookSummary }) => <BookListItem book={item} onPress={openBook} />,
    [openBook],
  );

  const hasQuery = search.trim().length > 0;

  return (
    <Screen edges={['left', 'right', 'bottom']} padded={false}>
      <View style={styles.toolbar}>
        <TextInput
          accessibilityLabel="Search books by title or author"
          placeholder="Search title or author"
          placeholderTextColor={colors.textSecondary}
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[
            styles.search,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        />
        <Button label="Add book" onPress={addBook} />
      </View>

      {state.status === 'loading' ? <LoadingView label="Loading books" /> : null}

      {state.status === 'error' ? (
        <MessageView
          title="Something went wrong"
          message={BOOK_ERROR_MESSAGES.load}
          actionLabel="Try again"
          onAction={retry}
        />
      ) : null}

      {state.status === 'ready' ? (
        <FlatList
          data={state.data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={state.data.length === 0 ? styles.emptyContent : styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            hasQuery ? (
              <MessageView
                title="No matching books"
                message={`Nothing matches "${search.trim()}". Try a different title or author.`}
              />
            ) : (
              <MessageView
                title="No books yet"
                message="Add a book to start tracking your reading. Everything stays on this device."
                actionLabel="Add your first book"
                onAction={addBook}
              />
            )
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  search: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  emptyContent: { flexGrow: 1 },
});
