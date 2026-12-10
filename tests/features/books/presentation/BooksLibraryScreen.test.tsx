import { fireEvent, screen } from '@testing-library/react-native';

import { BooksLibraryScreen } from '@/features/books';

import {
  createMockRepository,
  createMockRouter,
  makeBook,
  renderScreen,
  toSummary,
} from './helpers';

const mockRepository = createMockRepository();
const mockRouter = createMockRouter();

jest.mock('@/features/books/data/useBooksRepository', () => ({
  useBooksRepository: () => mockRepository,
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

describe('BooksLibraryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('shows an empty state with an add action when there are no books', async () => {
    mockRepository.listSummaries.mockResolvedValue([]);
    await renderScreen(<BooksLibraryScreen />);

    expect(await screen.findByText('No books yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first book' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/books/new');
  });

  it('lists books with derived status, pages and percentage', async () => {
    mockRepository.listSummaries.mockResolvedValue([
      toSummary(makeBook({ id: 1, title: 'Dune', currentPage: 0, totalPages: 400 })),
      toSummary(
        makeBook({ id: 2, title: 'Emma', author: null, currentPage: 150, totalPages: 300 }),
      ),
      toSummary(makeBook({ id: 3, title: 'Ulysses', currentPage: 730, totalPages: 730 })),
    ]);
    await renderScreen(<BooksLibraryScreen />);

    expect(await screen.findByText('Dune')).toBeOnTheScreen();
    expect(screen.getByText('3 books')).toBeOnTheScreen();

    // Each card announces title, author, status and progress as one accessible summary.
    expect(screen.getByLabelText('Dune, Frank Herbert, Not started, 0% read')).toBeOnTheScreen();
    expect(screen.getByLabelText('Emma, Reading, 50% read')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ulysses, Frank Herbert, Completed, 100% read')).toBeOnTheScreen();

    expect(screen.getByText('0 / 400 pages')).toBeOnTheScreen();
    expect(screen.getByText('0%')).toBeOnTheScreen();
    expect(screen.getByText('Not started')).toBeOnTheScreen();
    expect(screen.getByText('150 / 300 pages')).toBeOnTheScreen();
    expect(screen.getByText('50%')).toBeOnTheScreen();
    expect(screen.getByText('Reading')).toBeOnTheScreen();
    expect(screen.getByText('730 / 730 pages')).toBeOnTheScreen();
    expect(screen.getByText('100%')).toBeOnTheScreen();
    expect(screen.getByText('Completed')).toBeOnTheScreen();
  });

  it('opens a book when it is pressed', async () => {
    mockRepository.listSummaries.mockResolvedValue([toSummary(makeBook({ id: 42 }))]);
    await renderScreen(<BooksLibraryScreen />);

    await fireEvent.press(await screen.findByText('Dune'));
    expect(mockRouter.push).toHaveBeenCalledWith('/books/42');
  });

  it('searches through the repository and explains when nothing matches', async () => {
    mockRepository.listSummaries.mockResolvedValue([toSummary(makeBook())]);
    await renderScreen(<BooksLibraryScreen />);
    await screen.findByText('Dune');

    mockRepository.listSummaries.mockResolvedValue([]);
    await fireEvent.changeText(screen.getByLabelText('Search books by title or author'), 'tolkien');

    expect(mockRepository.listSummaries).toHaveBeenLastCalledWith('tolkien');
    expect(await screen.findByText('No matching books')).toBeOnTheScreen();
    expect(screen.queryByText('No books yet')).not.toBeOnTheScreen();
  });

  it('shows an error with retry when loading fails', async () => {
    mockRepository.listSummaries.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await renderScreen(<BooksLibraryScreen />);

    expect(await screen.findByText('Your books could not be loaded.')).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE_BUSY/)).not.toBeOnTheScreen();

    mockRepository.listSummaries.mockResolvedValue([toSummary(makeBook())]);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Dune')).toBeOnTheScreen();
  });

  it('offers the floating Add book button when there are books, but not on the empty library', async () => {
    mockRepository.listSummaries.mockResolvedValue([toSummary(makeBook())]);
    const { unmount } = await renderScreen(<BooksLibraryScreen />);

    await screen.findByText('Dune');
    await fireEvent.press(screen.getByRole('button', { name: 'Add book' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/books/new');
    await unmount();

    mockRepository.listSummaries.mockResolvedValue([]);
    await renderScreen(<BooksLibraryScreen />);
    await screen.findByText('No books yet');

    expect(screen.queryByRole('button', { name: 'Add book' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add your first book' })).toBeOnTheScreen();
  });

  it('counts search results', async () => {
    mockRepository.listSummaries.mockResolvedValue([toSummary(makeBook())]);
    await renderScreen(<BooksLibraryScreen />);
    await screen.findByText('1 book');

    await fireEvent.changeText(screen.getByLabelText('Search books by title or author'), 'dune');

    expect(await screen.findByText('1 result')).toBeOnTheScreen();
  });
});
