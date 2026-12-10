import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SearchField } from '@/shared/components/SearchField';

import type { BookSummary } from '../../domain/models/book';
import { BookListItem } from '../components/BookListItem';
import { BOOK_ERROR_MESSAGES } from '../errors';
import { useBookList } from '../hooks/useBookQueries';
import { bookRoutes } from '../routes';

const keyExtractor = (book: BookSummary) => String(book.id);
const Separator = () => <View style={styles.separator} />;

function countLabel(count: number, searching: boolean): string {
  if (searching) {
    return count === 1 ? '1 result' : `${count} results`;
  }
  return count === 1 ? '1 book' : `${count} books`;
}

export function BooksLibraryScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { state, retry } = useBookList(search);

  const openBook = useCallback((id: number) => router.push(bookRoutes.details(id)), [router]);
  const addBook = useCallback(() => router.push(bookRoutes.add), [router]);
  const renderItem = useCallback(
    ({ item }: { item: BookSummary }) => <BookListItem book={item} onPress={openBook} />,
    [openBook],
  );

  const query = search.trim();
  const searching = query.length > 0;
  // The empty library has its own "Add your first book" action, so the FAB would repeat it.
  const isEmptyLibrary = state.status === 'ready' && state.data.length === 0 && !searching;

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <View style={styles.search}>
        <SearchField
          accessibilityLabel="Search books by title or author"
          placeholder="Search title or author"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {state.status === 'loading' ? <LoadingView label="Loading books" /> : null}

      {state.status === 'error' ? (
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={BOOK_ERROR_MESSAGES.load}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      ) : null}

      {state.status === 'ready' ? (
        <FlatList
          data={state.data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={state.data.length === 0 ? styles.emptyContent : styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            state.data.length > 0 ? (
              <AppText variant="caption" tone="muted" style={styles.count}>
                {countLabel(state.data.length, searching)}
              </AppText>
            ) : undefined
          }
          ListEmptyComponent={
            searching ? (
              <MessageView
                icon="book-search-outline"
                title="No matching books"
                message={`Nothing matches "${query}". Try a different title or author.`}
              />
            ) : (
              <MessageView
                icon="bookshelf"
                title="No books yet"
                message="Add a book to start tracking your reading. Everything stays on this device."
                actionLabel="Add your first book"
                actionIcon="plus"
                onAction={addBook}
              />
            )
          }
        />
      ) : null}

      {state.status === 'ready' && !isEmptyLibrary ? (
        <FloatingActionButton label="Add book" icon="plus" onPress={addBook} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  content: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.fabClearance },
  emptyContent: { flexGrow: 1 },
  count: { marginBottom: spacing.sm },
  separator: { height: spacing.md },
});
