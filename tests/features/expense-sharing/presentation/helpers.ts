import type { ExpensesRepository } from '@/features/expense-sharing/data/expenses.repository';
import type { GroupsRepository } from '@/features/expense-sharing/data/groups.repository';
import type { PeopleRepository } from '@/features/expense-sharing/data/people.repository';
import type { SettlementsRepository } from '@/features/expense-sharing/data/settlements.repository';
import type { GroupDetails, GroupSummary } from '@/features/expense-sharing/domain/models/group';
import type { Person } from '@/features/expense-sharing/domain/models/person';

/**
 * Screen tests replace the repositories (no SQLite in jsdom) and the router. Components,
 * validation and domain rules run for real. Repository behaviour against real SQLite is
 * covered by tests/integration/expenseSharing.test.ts.
 */
type Mocked<T> = { [K in keyof T]: jest.Mock };

export interface MockRepositories {
  people: Mocked<PeopleRepository>;
  groups: Mocked<GroupsRepository>;
  expenses: Mocked<ExpensesRepository>;
  settlements: Mocked<SettlementsRepository>;
}

export function createMockRepositories(): MockRepositories {
  return {
    people: {
      getSelf: jest.fn().mockResolvedValue(null),
      createSelf: jest.fn(),
      list: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      rename: jest.fn(),
      setArchived: jest.fn(),
      activeGroupCount: jest.fn().mockResolvedValue(0),
    },
    groups: {
      list: jest.fn().mockResolvedValue([]),
      findDetails: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
      setMembers: jest.fn(),
      setArchived: jest.fn(),
    },
    expenses: {
      balancesForGroup: jest
        .fn()
        .mockResolvedValue({ expenseCount: 0, balances: [], suggestions: [] }),
      listForGroup: jest.fn().mockResolvedValue([]),
      findDetails: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
    settlements: {
      listForGroup: jest.fn().mockResolvedValue([]),
      findDetails: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    },
  };
}

export function createMockRouter() {
  return { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
}

export function makePerson(overrides: Partial<Person> = {}): Person {
  return {
    id: 2,
    name: 'Rahul',
    isSelf: false,
    isArchived: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

export const SELF = makePerson({ id: 1, name: 'Asha', isSelf: true });

export function makeGroupSummary(overrides: Partial<GroupSummary> = {}): GroupSummary {
  return {
    id: 10,
    name: 'Goa trip',
    startDate: '2026-03-01',
    endDate: '2026-03-08',
    isArchived: false,
    memberCount: 3,
    ...overrides,
  };
}

export function makeGroupDetails(overrides: Partial<GroupDetails> = {}): GroupDetails {
  return {
    id: 10,
    name: 'Goa trip',
    description: 'Beach week',
    startDate: '2026-03-01',
    endDate: '2026-03-08',
    isArchived: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    members: [SELF, makePerson({ id: 2, name: 'Rahul' }), makePerson({ id: 3, name: 'Meera' })],
    ...overrides,
  };
}
