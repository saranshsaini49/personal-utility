import { fireEvent, render, screen } from '@testing-library/react-native';

import { AddBookScreen, EditBookScreen } from '@/features/books';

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

const field = (label: string) => screen.getByLabelText(label);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('AddBookScreen', () => {
  it('shows understandable errors and saves nothing when required fields are invalid', async () => {
    await render(<AddBookScreen />);

    await fireEvent.changeText(field('Total pages'), '12.5');
    await press('Save book');

    expect(screen.getByText('Enter a title.')).toBeOnTheScreen();
    expect(screen.getByText('Use a whole number, like 320.')).toBeOnTheScreen();
    expect(mockRepository.create).not.toHaveBeenCalled();
  });

  it('does not offer a current page field when adding', async () => {
    await render(<AddBookScreen />);

    expect(screen.queryByLabelText('Current page')).not.toBeOnTheScreen();
  });

  it('saves a trimmed book and opens it', async () => {
    mockRepository.create.mockResolvedValue(makeBook({ id: 9 }));
    await render(<AddBookScreen />);

    await fireEvent.changeText(field('Title'), '  Dune ');
    await fireEvent.changeText(field('Author (optional)'), 'Frank Herbert');
    await fireEvent.changeText(field('Total pages'), '412');
    await press('Save book');

    expect(mockRepository.create).toHaveBeenCalledWith({
      title: 'Dune',
      author: 'Frank Herbert',
      totalPages: 412,
      notes: null,
    });
    expect(mockRouter.replace).toHaveBeenCalledWith('/books/9');
  });

  it('keeps the form and explains when saving fails', async () => {
    mockRepository.create.mockRejectedValue(new Error('CHECK constraint failed'));
    await render(<AddBookScreen />);

    await fireEvent.changeText(field('Title'), 'Dune');
    await fireEvent.changeText(field('Total pages'), '412');
    await press('Save book');

    expect(await screen.findByText(/could not be saved/)).toBeOnTheScreen();
    expect(field('Title')).toHaveDisplayValue('Dune');
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('cancels without saving', async () => {
    await render(<AddBookScreen />);

    await press('Cancel');

    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRepository.create).not.toHaveBeenCalled();
  });
});

describe('EditBookScreen', () => {
  const book = makeBook({ id: 3, totalPages: 300, currentPage: 250, notes: 'Good so far' });

  beforeEach(() => {
    mockRepository.findById.mockResolvedValue(book);
  });

  it('pre-fills the form with the saved book', async () => {
    await render(<EditBookScreen bookId={3} />);

    expect(await screen.findByDisplayValue('Dune')).toBeOnTheScreen();
    expect(field('Total pages')).toHaveDisplayValue('300');
    expect(field('Current page')).toHaveDisplayValue('250');
    expect(field('Notes (optional)')).toHaveDisplayValue('Good so far');
  });

  it('blocks lowering total pages below the current page until the page is adjusted', async () => {
    await render(<EditBookScreen bookId={3} />);
    await screen.findByDisplayValue('Dune');

    await fireEvent.changeText(field('Total pages'), '200');
    await press('Save changes');

    expect(
      screen.getByText('The book has 200 pages, so the current page can be at most 200.'),
    ).toBeOnTheScreen();
    expect(mockRepository.update).not.toHaveBeenCalled();

    mockRepository.update.mockResolvedValue({ ...book, totalPages: 200, currentPage: 180 });
    await fireEvent.changeText(field('Current page'), '180');
    await press('Save changes');

    expect(mockRepository.update).toHaveBeenCalledWith(3, {
      title: 'Dune',
      author: 'Frank Herbert',
      totalPages: 200,
      currentPage: 180,
      notes: 'Good so far',
    });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('reports a book deleted in the meantime instead of pretending to save', async () => {
    mockRepository.update.mockResolvedValue(null);
    await render(<EditBookScreen bookId={3} />);
    await screen.findByDisplayValue('Dune');

    await press('Save changes');

    expect(await screen.findByText(/could not be saved/)).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('shows "Book not found" for an unknown book', async () => {
    mockRepository.findById.mockResolvedValue(null);
    await render(<EditBookScreen bookId={99} />);

    expect(await screen.findByText('Book not found')).toBeOnTheScreen();
    await press('Back to books');
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/books');
  });

  it('shows "Book not found" without querying for an invalid route id', async () => {
    await render(<EditBookScreen bookId={null} />);

    expect(await screen.findByText('Book not found')).toBeOnTheScreen();
    expect(mockRepository.findById).not.toHaveBeenCalled();
  });
});
