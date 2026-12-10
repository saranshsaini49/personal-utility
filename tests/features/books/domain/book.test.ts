import {
  clampPage,
  displayPercent,
  progressPercent,
  readingStatus,
  remainingPages,
} from '@/features/books/domain/models/book';

const progress = (currentPage: number, totalPages: number) => ({ currentPage, totalPages });

describe('readingStatus', () => {
  it('is "not-started" at page 0', () => {
    expect(readingStatus(progress(0, 300))).toBe('not-started');
  });

  it('is "reading" between the first and last page', () => {
    expect(readingStatus(progress(1, 300))).toBe('reading');
    expect(readingStatus(progress(299, 300))).toBe('reading');
  });

  it('is "completed" on the last page, including one-page books', () => {
    expect(readingStatus(progress(300, 300))).toBe('completed');
    expect(readingStatus(progress(1, 1))).toBe('completed');
  });
});

describe('progressPercent', () => {
  it('is (currentPage / totalPages) * 100 without rounding', () => {
    expect(progressPercent(progress(0, 300))).toBe(0);
    expect(progressPercent(progress(150, 300))).toBe(50);
    expect(progressPercent(progress(1, 3))).toBeCloseTo(33.333, 3);
    expect(progressPercent(progress(300, 300))).toBe(100);
  });

  it('never divides by zero', () => {
    expect(progressPercent(progress(0, 0))).toBe(0);
  });
});

describe('displayPercent', () => {
  it('rounds down, so only a completed book shows 100%', () => {
    expect(displayPercent(progress(999, 1000))).toBe(99);
    expect(displayPercent(progress(2, 3))).toBe(66);
    expect(displayPercent(progress(1000, 1000))).toBe(100);
  });
});

describe('remainingPages', () => {
  it('is totalPages - currentPage', () => {
    expect(remainingPages(progress(0, 300))).toBe(300);
    expect(remainingPages(progress(120, 300))).toBe(180);
    expect(remainingPages(progress(300, 300))).toBe(0);
  });
});

describe('clampPage', () => {
  it('keeps pages within 0..totalPages and drops fractions', () => {
    expect(clampPage(-1, 300)).toBe(0);
    expect(clampPage(150, 300)).toBe(150);
    expect(clampPage(301, 300)).toBe(300);
    expect(clampPage(12.7, 300)).toBe(12);
  });
});
