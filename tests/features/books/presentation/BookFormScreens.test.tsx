import { act, fireEvent, screen } from '@testing-library/react-native';

import { AddBookScreen, EditBookScreen } from '@/features/books';

import { notify } from '@/shared/feedback';

import {
  createMockRepository,
  createMockRouter,
  doubleTap,
  makeBook,
  renderScreen,
} from './helpers';

const mockRepository = createMockRepository();
const mockRouter = createMockRouter();

jest.mock('@/features/books/data/useBooksRepository', () => ({
  useBooksRepository: () => mockRepository,
}));
jest.mock('@/shared/feedback', () => ({
  ...jest.requireActual<typeof import('@/shared/feedback')>('@/shared/feedback'),
  notify: jest.fn(),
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
    await renderScreen(<AddBookScreen />);

    await fireEvent.changeText(field('Total pages'), '12.5');
    await press('Save book');

    expect(screen.getByText('Enter a title.')).toBeOnTheScreen();
    expect(screen.getByText('Use a whole number, like 320.')).toBeOnTheScreen();
    expect(screen.getByText('Check the highlighted fields and try again.')).toBeOnTheScreen();
    expect(mockRepository.create).not.toHaveBeenCalled();
  });

  it('marks required fields and names optional ones', async () => {
    await renderScreen(<AddBookScreen />);

    expect(screen.getAllByText(' *')).toHaveLength(2); // title and total pages
    expect(screen.getByLabelText('Author (optional)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Notes (optional)')).toBeOnTheScreen();
  });

  it('creates the book only once when Save is pressed repeatedly', async () => {
    mockRepository.create.mockResolvedValue(makeBook({ id: 4 }));
    await renderScreen(<AddBookScreen />);
    await fireEvent.changeText(field('Title'), 'Dune');
    await fireEvent.changeText(field('Total pages'), '412');

    const saveButton = screen.getByRole('button', { name: 'Save book' });
    await doubleTap(saveButton);

    expect(mockRepository.create).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

  it('keeps the form and explains when saving fails', async () => {
    mockRepository.create.mockRejectedValue(new Error('CHECK constraint failed'));
    await renderScreen(<AddBookScreen />);

    await fireEvent.changeText(field('Title'), 'Dune');
    await fireEvent.changeText(field('Total pages'), '412');
    await press('Save book');

    expect(await screen.findByText(/could not be saved/)).toBeOnTheScreen();
    expect(field('Title')).toHaveDisplayValue('Dune');
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('cancels without saving', async () => {
    await renderScreen(<AddBookScreen />);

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
    await renderScreen(<EditBookScreen bookId={3} />);

    expect(await screen.findByDisplayValue('Dune')).toBeOnTheScreen();
    expect(field('Total pages')).toHaveDisplayValue('300');
    expect(field('Current page')).toHaveDisplayValue('250');
    expect(field('Notes (optional)')).toHaveDisplayValue('Good so far');
  });

  it('blocks lowering total pages below the current page until the page is adjusted', async () => {
    await renderScreen(<EditBookScreen bookId={3} />);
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
    expect(notify).toHaveBeenCalledWith('Changes saved');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('reports a book deleted in the meantime instead of pretending to save', async () => {
    mockRepository.update.mockResolvedValue(null);
    await renderScreen(<EditBookScreen bookId={3} />);
    await screen.findByDisplayValue('Dune');

    await press('Save changes');

    expect(await screen.findByText(/could not be saved/)).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('shows "Book not found" for an unknown book', async () => {
    mockRepository.findById.mockResolvedValue(null);
    await renderScreen(<EditBookScreen bookId={99} />);

    expect(await screen.findByText('Book not found')).toBeOnTheScreen();
    await press('Back to books');
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/books');
  });

  it('shows "Book not found" without querying for an invalid route id', async () => {
    await renderScreen(<EditBookScreen bookId={null} />);

    expect(await screen.findByText('Book not found')).toBeOnTheScreen();
    expect(mockRepository.findById).not.toHaveBeenCalled();
  });
});
