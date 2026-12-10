import { avatarColorIndex } from '@/shared/components/Avatar';

import {
  formatDate,
  formatDateRange,
  fromIsoDate,
  isIsoDate,
  toIsoDate,
} from '@/features/expense-sharing/domain/dates';
import { isEditable } from '@/features/expense-sharing/domain/models/group';
import {
  canArchive,
  canJoinGroups,
  compareForDisplay,
  initials,
  nameKey,
  normalizeName,
} from '@/features/expense-sharing/domain/models/person';
import {
  EMPTY_GROUP_FORM,
  parseId,
  SHARING_LIMITS,
  validateGroup,
  validatePersonName,
} from '@/features/expense-sharing/domain/validation/sharingValidation';

const person = (
  overrides: Partial<{ id: number; name: string; isSelf: boolean; isArchived: boolean }>,
) => ({
  id: 1,
  name: 'Rahul',
  isSelf: false,
  isArchived: false,
  ...overrides,
});

describe('person names', () => {
  it('normalizes whitespace and builds a case-insensitive key', () => {
    expect(normalizeName('  Rahul   Kumar ')).toBe('Rahul Kumar');
    expect(nameKey('  RAHUL   kumar ')).toBe('rahul kumar');
    expect(nameKey('Zoë')).toBe(nameKey('ZOË'));
  });

  it('makes initials from the first and last word', () => {
    expect(initials('Rahul Kumar')).toBe('RK');
    expect(initials('Asha')).toBe('A');
    expect(initials('anna maria  lopez')).toBe('AL');
    expect(initials('éva')).toBe('É');
  });

  it('validates required and maximum length, returning the normalized name', () => {
    expect(validatePersonName('  Rahul  K ')).toEqual({ ok: true, value: 'Rahul K' });
    expect(validatePersonName('   ')).toEqual({ ok: false, errors: { name: 'Enter a name.' } });
    expect(validatePersonName('x'.repeat(SHARING_LIMITS.personNameMaxLength + 1)).ok).toBe(false);
  });
});

describe('self and archive rules', () => {
  it('never allows archiving self, or archiving twice', () => {
    expect(canArchive(person({ isSelf: true }))).toBe(false);
    expect(canArchive(person({ isArchived: true }))).toBe(false);
    expect(canArchive(person({}))).toBe(true);
  });

  it('keeps archived people out of new groups', () => {
    expect(canJoinGroups(person({ isArchived: true }))).toBe(false);
    expect(canJoinGroups(person({}))).toBe(true);
  });

  it('orders self first, then by name ignoring case', () => {
    const sorted = [
      person({ id: 1, name: 'bala' }),
      person({ id: 2, name: 'Zoe', isSelf: true }),
      person({ id: 3, name: 'Arjun' }),
    ].sort(compareForDisplay);

    expect(sorted.map((p) => p.name)).toEqual(['Zoe', 'Arjun', 'bala']);
  });

  it('treats archived groups as read-only', () => {
    expect(isEditable({ isArchived: true })).toBe(false);
    expect(isEditable({ isArchived: false })).toBe(true);
  });
});

describe('calendar dates', () => {
  it('accepts only real days in YYYY-MM-DD form', () => {
    expect(isIsoDate('2026-03-01')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('01/03/2026')).toBe(false);
  });

  it('round-trips local calendar days without time-zone drift', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(fromIsoDate('2026-12-31'))).toBe('2026-12-31');
  });

  it('formats single dates and compact ranges', () => {
    expect(formatDate('2026-03-01')).toBe('1 Mar 2026');
    expect(formatDateRange('2026-03-01', '2026-03-08')).toBe('1 – 8 Mar 2026');
    expect(formatDateRange('2026-02-28', '2026-03-03')).toBe('28 Feb – 3 Mar 2026');
    expect(formatDateRange('2025-12-30', '2026-01-02')).toBe('30 Dec 2025 – 2 Jan 2026');
    expect(formatDateRange('2026-03-01', '2026-03-01')).toBe('1 Mar 2026');
    expect(formatDateRange('2026-03-01', null)).toBe('From 1 Mar 2026');
    expect(formatDateRange(null, '2026-03-01')).toBe('Until 1 Mar 2026');
    expect(formatDateRange(null, null)).toBeNull();
  });
});

describe('validateGroup', () => {
  const values = { ...EMPTY_GROUP_FORM, name: 'Goa trip' };

  it('trims text, turns a blank description into null and keeps optional dates', () => {
    expect(validateGroup({ ...values, name: '  Goa   trip ', description: '  ' })).toEqual({
      ok: true,
      value: { name: 'Goa trip', description: null, startDate: null, endDate: null },
    });
  });

  it('requires a name', () => {
    expect(validateGroup({ ...values, name: '  ' })).toEqual({
      ok: false,
      errors: { name: 'Enter a group name.' },
    });
  });

  it('accepts a single date or an ordered range, including a one-day group', () => {
    expect(validateGroup({ ...values, startDate: '2026-03-01' }).ok).toBe(true);
    expect(validateGroup({ ...values, endDate: '2026-03-01' }).ok).toBe(true);
    expect(validateGroup({ ...values, startDate: '2026-03-01', endDate: '2026-03-01' }).ok).toBe(
      true,
    );
  });

  it('rejects an end date before the start date, on the end date', () => {
    expect(validateGroup({ ...values, startDate: '2026-03-08', endDate: '2026-03-01' })).toEqual({
      ok: false,
      errors: { endDate: 'The end date cannot be before the start date.' },
    });
  });

  it('rejects malformed dates and an overlong description', () => {
    const result = validateGroup({
      ...values,
      startDate: '2026-02-30',
      description: 'x'.repeat(SHARING_LIMITS.descriptionMaxLength + 1),
    });
    expect(result.ok ? {} : result.errors).toEqual({
      startDate: 'Choose a valid start date.',
      description: expect.stringContaining('Keep the description'),
    });
  });
});

describe('parseId and avatar colors', () => {
  it('parses positive integer route ids only', () => {
    expect(parseId('12')).toBe(12);
    expect(parseId(['3'])).toBe(3);
    expect(parseId('0')).toBeNull();
    expect(parseId('abc')).toBeNull();
    expect(parseId(undefined)).toBeNull();
  });

  it('picks a stable color per id and spreads sequential ids across the palette', () => {
    expect(avatarColorIndex(7, 8)).toBe(avatarColorIndex(7, 8));
    const used = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((id) => avatarColorIndex(id, 8)));
    expect(used.size).toBe(8);
    expect(avatarColorIndex(-3, 8)).toBeGreaterThanOrEqual(0);
    expect(avatarColorIndex(123456, 8)).toBeGreaterThanOrEqual(0);
    expect(avatarColorIndex(123456, 8)).toBeLessThan(8);
  });
});
