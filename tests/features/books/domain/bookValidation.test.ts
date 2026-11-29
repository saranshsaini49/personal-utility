import {
  BOOK_LIMITS,
  EMPTY_BOOK_FORM,
  parseBookId,
  toBookFormValues,
  validateBookUpdate,
  validateCurrentPage,
  validateNewBook,
  type BookFormValues,
} from '@/features/books/domain/validation/bookValidation';

const form = (overrides: Partial<BookFormValues> = {}): BookFormValues => ({
  ...EMPTY_BOOK_FORM,
  title: 'Dune',
  totalPages: '412',
  ...overrides,
});

const errorsOf = (result: ReturnType<typeof validateNewBook | typeof validateBookUpdate>) =>
  result.ok ? {} : result.errors;

describe('validateNewBook', () => {
  it('accepts a minimal book and trims text, turning blank optional fields into null', () => {
    expect(validateNewBook(form({ title: '  Dune  ', author: '   ', notes: '' }))).toEqual({
      ok: true,
      value: { title: 'Dune', author: null, totalPages: 412, notes: null },
    });
  });

  it('keeps optional author and notes when given', () => {
    const result = validateNewBook(form({ author: ' Frank Herbert ', notes: ' Classic ' }));

    expect(result.ok && result.value).toMatchObject({ author: 'Frank Herbert', notes: 'Classic' });
  });

  it('requires a non-blank title', () => {
    expect(errorsOf(validateNewBook(form({ title: '' }))).title).toBe('Enter a title.');
    expect(errorsOf(validateNewBook(form({ title: '   ' }))).title).toBe('Enter a title.');
  });

  it('requires total pages', () => {
    expect(errorsOf(validateNewBook(form({ totalPages: ' ' }))).totalPages).toBe(
      'Enter the number of pages.',
    );
  });

  it.each(['0', '00'])('rejects %s total pages', (totalPages) => {
    expect(errorsOf(validateNewBook(form({ totalPages }))).totalPages).toBe(
      'A book needs at least 1 page.',
    );
  });

  it.each(['12.5', '-3', '1e3', 'abc', '3 00', '+5'])(
    'rejects "%s" as a non-whole number',
    (totalPages) => {
      expect(errorsOf(validateNewBook(form({ totalPages }))).totalPages).toBe(
        'Use a whole number, like 320.',
      );
    },
  );

  it('rejects an unrealistically large page count', () => {
    expect(
      errorsOf(validateNewBook(form({ totalPages: String(BOOK_LIMITS.maxPages + 1) }))).totalPages,
    ).toMatch(/or fewer/);
  });

  it('reports every invalid field at once', () => {
    expect(Object.keys(errorsOf(validateNewBook(form({ title: '', totalPages: '0' }))))).toEqual([
      'title',
      'totalPages',
    ]);
  });
});

describe('validateCurrentPage', () => {
  it('accepts 0 and the last page', () => {
    expect(validateCurrentPage('0', 300)).toEqual({ ok: true, value: 0 });
    expect(validateCurrentPage('300', 300)).toEqual({ ok: true, value: 300 });
  });

  it('rejects a page beyond the total and names the limit', () => {
    expect(validateCurrentPage('301', 300)).toEqual({
      ok: false,
      errors: 'The book has 300 pages, so the current page can be at most 300.',
    });
  });

  it.each(['-1', '2.5', 'ten', ''])('rejects "%s"', (input) => {
    expect(validateCurrentPage(input, 300).ok).toBe(false);
  });
});

describe('validateBookUpdate', () => {
  it('accepts an edit that keeps progress within the total', () => {
    expect(validateBookUpdate(form({ totalPages: '300', currentPage: '120' }))).toEqual({
      ok: true,
      value: { title: 'Dune', author: null, notes: null, totalPages: 300, currentPage: 120 },
    });
  });

  it('requires the current page to be adjusted when total pages drop below it', () => {
    const result = validateBookUpdate(form({ totalPages: '200', currentPage: '250' }));

    expect(result.ok).toBe(false);
    expect(errorsOf(result)).toEqual({
      currentPage: 'The book has 200 pages, so the current page can be at most 200.',
    });
  });

  it('accepts the same edit once the current page is lowered', () => {
    expect(validateBookUpdate(form({ totalPages: '200', currentPage: '200' })).ok).toBe(true);
  });

  it('does not check the current page against an invalid total', () => {
    expect(errorsOf(validateBookUpdate(form({ totalPages: 'x', currentPage: '5' })))).toEqual({
      totalPages: 'Use a whole number, like 320.',
    });
  });
});

describe('toBookFormValues', () => {
  it('maps a book to form text, using empty strings for missing optional fields', () => {
    expect(
      toBookFormValues({
        id: 1,
        title: 'Dune',
        author: null,
        totalPages: 412,
        currentPage: 10,
        notes: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      }),
    ).toEqual({ title: 'Dune', author: '', totalPages: '412', currentPage: '10', notes: '' });
  });
});

describe('parseBookId', () => {
  it('accepts positive integer ids', () => {
    expect(parseBookId('7')).toBe(7);
    expect(parseBookId(['12'])).toBe(12);
  });

  it.each([undefined, '', '0', '-1', '1.5', 'abc', '07', '99999999999999999999'])(
    'rejects %p',
    (param) => {
      expect(parseBookId(param)).toBeNull();
    },
  );
});
