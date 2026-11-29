import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { BookDetailsScreen, UpdateProgressScreen } from '@/features/books';

import { createMockRepository, createMockRouter, makeBook } from './helpers';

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

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('UpdateProgressScreen', () => {
  const book = makeBook({ id: 5, currentPage: 100, totalPages: 400 });

  beforeEach(() => {
    mockRepository.findById.mockResolvedValue(book);
  });

  const pageField = () => screen.getByLabelText('Current page');

  it('rejects a page beyond the total and saves nothing', async () => {
    await render(<UpdateProgressScreen bookId={5} />);

    await fireEvent.changeText(await screen.findByLabelText('Current page'), '401');
    await press('Save progress');

    expect(
      screen.getByText('The book has 400 pages, so the current page can be at most 400.'),
    ).toBeOnTheScreen();
    expect(mockRepository.updateProgress).not.toHaveBeenCalled();
  });

  it.each([
    ['-1', 'Use a whole number of 0 or more.'],
    ['12.5', 'Use a whole number of 0 or more.'],
    ['', 'Enter the page you are on. Use 0 if you have not started.'],
  ])('rejects "%s"', async (input, message) => {
    await render(<UpdateProgressScreen bookId={5} />);

    await fireEvent.changeText(await screen.findByLabelText('Current page'), input);
    await press('Save progress');

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(mockRepository.updateProgress).not.toHaveBeenCalled();
  });

  it('allows resetting progress to page 0', async () => {
    mockRepository.updateProgress.mockResolvedValue({ ...book, currentPage: 0 });
    await render(<UpdateProgressScreen bookId={5} />);

    await fireEvent.changeText(await screen.findByLabelText('Current page'), '0');

    expect(screen.getByText('Not started')).toBeOnTheScreen();
    await press('Save progress');
    expect(mockRepository.updateProgress).toHaveBeenCalledWith(5, 0);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('previews progress while typing and can mark the book as finished', async () => {
    mockRepository.updateProgress.mockResolvedValue({ ...book, currentPage: 400 });
    await render(<UpdateProgressScreen bookId={5} />);

    await fireEvent.changeText(await screen.findByLabelText('Current page'), '200');
    expect(screen.getByText('200 / 400 pages · 50%')).toBeOnTheScreen();

    await press('Mark as finished');
    expect(pageField()).toHaveDisplayValue('400');
    expect(screen.getByText('Completed')).toBeOnTheScreen();

    await press('Save progress');
    expect(mockRepository.updateProgress).toHaveBeenCalledWith(5, 400);
  });

  it('keeps the screen open and explains when saving fails', async () => {
    mockRepository.updateProgress.mockRejectedValue(new Error('disk I/O error'));
    await render(<UpdateProgressScreen bookId={5} />);

    await fireEvent.changeText(await screen.findByLabelText('Current page'), '150');
    await press('Save progress');

    expect(await screen.findByText(/could not be saved/)).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('BookDetailsScreen', () => {
  const book = makeBook({ id: 8, currentPage: 120, totalPages: 300, notes: 'Re-reading' });

  beforeEach(() => {
    mockRepository.findById.mockResolvedValue(book);
  });

  it('shows the book, derived progress figures and notes', async () => {
    await render(<BookDetailsScreen bookId={8} />);

    expect(await screen.findByRole('header', { name: 'Dune' })).toBeOnTheScreen();
    expect(screen.getByText('Frank Herbert')).toBeOnTheScreen();
    expect(screen.getByText('180')).toBeOnTheScreen(); // remaining pages
    expect(screen.getByText('40%')).toBeOnTheScreen();
    expect(screen.getAllByText('Reading').length).toBeGreaterThan(0);
    expect(screen.getByText('Re-reading')).toBeOnTheScreen();
  });

  it('falls back to readable text when optional fields are missing', async () => {
    mockRepository.findById.mockResolvedValue({ ...book, author: null, notes: null });
    await render(<BookDetailsScreen bookId={8} />);

    expect(await screen.findByText('Author not added')).toBeOnTheScreen();
    expect(screen.getByText('No notes yet.')).toBeOnTheScreen();
  });

  it('navigates to progress and edit', async () => {
    await render(<BookDetailsScreen bookId={8} />);
    await screen.findByText('Dune');

    await press('Update progress');
    await press('Edit book');

    expect(mockRouter.push).toHaveBeenNthCalledWith(1, '/books/8/progress');
    expect(mockRouter.push).toHaveBeenNthCalledWith(2, '/books/8/edit');
  });

  it('deletes only after confirmation, then returns to the library', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<BookDetailsScreen bookId={8} />);
    await screen.findByText('Dune');

    await press('Delete book');
    expect(mockRepository.remove).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0]?.[2] as AlertButton[];
    expect(buttons.map((button) => button.text)).toEqual(['Cancel', 'Delete']);
    // The Alert is native, so its button is pressed by hand inside act().
    await act(async () => {
      buttons[1]?.onPress?.();
    });

    expect(mockRepository.remove).toHaveBeenCalledWith(8);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/books');
  });
});
