import type { Book, BookUpdateInput, NewBookInput } from '../models/book';

export const BOOK_LIMITS = {
  titleMaxLength: 200,
  authorMaxLength: 200,
  notesMaxLength: 5000,
  maxPages: 100_000,
} as const;

/** Raw text as typed into the book form. */
export interface BookFormValues {
  title: string;
  author: string;
  totalPages: string;
  notes: string;
  /** Only edited in the Edit form. Add always starts at page 0. */
  currentPage: string;
}

export type BookFormErrors = Partial<Record<keyof BookFormValues, string>>;

export type ValidationResult<T, E> = { ok: true; value: T } | { ok: false; errors: E };

export const EMPTY_BOOK_FORM: BookFormValues = {
  title: '',
  author: '',
  totalPages: '',
  notes: '',
  currentPage: '0',
};

export function toBookFormValues(book: Book): BookFormValues {
  return {
    title: book.title,
    author: book.author ?? '',
    totalPages: String(book.totalPages),
    notes: book.notes ?? '',
    currentPage: String(book.currentPage),
  };
}

/** Accepts digits only, so "12.5", "-3", "1e3" and "" are all rejected. */
function parseWholeNumber(input: string): number | null {
  const trimmed = input.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

function optionalText(input: string): string | null {
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateTotalPages(input: string): { value?: number; error?: string } {
  const value = parseWholeNumber(input);
  if (input.trim() === '') {
    return { error: 'Enter the number of pages.' };
  }
  if (value === null) {
    return { error: 'Use a whole number, like 320.' };
  }
  if (value < 1) {
    return { error: 'A book needs at least 1 page.' };
  }
  if (value > BOOK_LIMITS.maxPages) {
    return { error: `Use ${BOOK_LIMITS.maxPages.toLocaleString('en-US')} pages or fewer.` };
  }
  return { value };
}

/** Checks 0 <= currentPage <= totalPages and returns an understandable message otherwise. */
export function validateCurrentPage(
  input: string,
  totalPages: number,
): ValidationResult<number, string> {
  const value = parseWholeNumber(input);
  if (input.trim() === '') {
    return { ok: false, errors: 'Enter the page you are on. Use 0 if you have not started.' };
  }
  if (value === null) {
    return { ok: false, errors: 'Use a whole number of 0 or more.' };
  }
  if (value > totalPages) {
    return {
      ok: false,
      errors: `The book has ${totalPages} pages, so the current page can be at most ${totalPages}.`,
    };
  }
  return { ok: true, value };
}

function validateCommonFields(values: BookFormValues, errors: BookFormErrors) {
  const title = values.title.trim();
  if (title.length === 0) {
    errors.title = 'Enter a title.';
  } else if (title.length > BOOK_LIMITS.titleMaxLength) {
    errors.title = `Keep the title under ${BOOK_LIMITS.titleMaxLength} characters.`;
  }
  if (values.author.trim().length > BOOK_LIMITS.authorMaxLength) {
    errors.author = `Keep the author under ${BOOK_LIMITS.authorMaxLength} characters.`;
  }
  if (values.notes.trim().length > BOOK_LIMITS.notesMaxLength) {
    errors.notes = `Keep notes under ${BOOK_LIMITS.notesMaxLength} characters.`;
  }

  const totalPages = validateTotalPages(values.totalPages);
  if (totalPages.error) {
    errors.totalPages = totalPages.error;
  }

  return {
    title,
    author: optionalText(values.author),
    notes: optionalText(values.notes),
    totalPages: totalPages.value,
  };
}

export function validateNewBook(
  values: BookFormValues,
): ValidationResult<NewBookInput, BookFormErrors> {
  const errors: BookFormErrors = {};
  const { totalPages, ...fields } = validateCommonFields(values, errors);

  if (totalPages === undefined || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { ...fields, totalPages } };
}

/**
 * Validates an edit. If the total is lowered below the current page, the current page
 * must be adjusted by the user. It is never clamped silently.
 */
export function validateBookUpdate(
  values: BookFormValues,
): ValidationResult<BookUpdateInput, BookFormErrors> {
  const errors: BookFormErrors = {};
  const { totalPages, ...fields } = validateCommonFields(values, errors);

  let currentPage: number | undefined;
  if (totalPages !== undefined) {
    const result = validateCurrentPage(values.currentPage, totalPages);
    if (result.ok) {
      currentPage = result.value;
    } else {
      errors.currentPage = result.errors;
    }
  }

  if (totalPages === undefined || currentPage === undefined || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { ...fields, totalPages, currentPage } };
}

/** Parses an Expo Router `[id]` param. Returns null for anything but a positive integer. */
export function parseBookId(param: string | string[] | undefined): number | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}
