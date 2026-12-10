import {
  computeBalances,
  suggestSettlements,
  type SettlementSuggestion,
} from '@/features/expense-sharing/domain/balances';

const person = (
  id: number,
  name: string,
  extra: { isSelf?: boolean; isArchived?: boolean } = {},
) => ({
  id,
  name,
  isSelf: extra.isSelf ?? false,
  isArchived: extra.isArchived ?? false,
});
const nets = (entries: [number, number][]) =>
  entries.map(([personId, netPaise]) => ({ personId, netPaise }));

/** Applying the suggestions must bring every balance to exactly zero. */
function settles(
  balances: { personId: number; netPaise: number }[],
  suggestions: SettlementSuggestion[],
) {
  const remaining = new Map(balances.map((b) => [b.personId, b.netPaise]));
  for (const s of suggestions) {
    expect(s.fromPersonId).not.toBe(s.toPersonId);
    expect(Number.isInteger(s.amountPaise) && s.amountPaise > 0).toBe(true);
    remaining.set(s.fromPersonId, remaining.get(s.fromPersonId)! + s.amountPaise);
    remaining.set(s.toPersonId, remaining.get(s.toPersonId)! - s.amountPaise);
  }
  return [...remaining.values()].every((value) => value === 0);
}

describe('computeBalances', () => {
  it('derives paid, owed and net (positive, negative, zero), self first, archived included', () => {
    const balances = computeBalances(
      [
        person(2, 'Rahul'),
        person(3, 'Old', { isArchived: true }),
        person(1, 'Asha', { isSelf: true }),
        person(4, 'Meera'),
      ],
      [
        { personId: 1, amountPaise: 60000 },
        { personId: 2, amountPaise: 30000 },
        { personId: 1, amountPaise: 1000 },
      ],
      [
        { personId: 1, amountPaise: 30500 },
        { personId: 2, amountPaise: 30000 },
        { personId: 3, amountPaise: 30500 },
      ],
    );

    expect(balances.map((b) => [b.person.name, b.paidPaise, b.owedPaise, b.netPaise])).toEqual([
      ['Asha', 61000, 30500, 30500],
      ['Meera', 0, 0, 0],
      ['Old', 0, 30500, -30500],
      ['Rahul', 30000, 30000, 0],
    ]);
  });
});

describe('suggestSettlements', () => {
  it('one creditor, multiple debtors: the example from the spec', () => {
    const balances = nets([
      [1, 100000],
      [2, -60000],
      [3, -40000],
    ]);
    const suggestions = suggestSettlements(balances);

    expect(suggestions).toEqual([
      { fromPersonId: 2, toPersonId: 1, amountPaise: 60000 },
      { fromPersonId: 3, toPersonId: 1, amountPaise: 40000 },
    ]);
    expect(settles(balances, suggestions)).toBe(true);
  });

  it('multiple creditors and debtors: settles exactly in at most n - 1 payments', () => {
    const balances = nets([
      [1, 70001],
      [2, 29999],
      [3, -50000],
      [4, -30000],
      [5, -20000],
      [6, 0],
    ]);
    const suggestions = suggestSettlements(balances);

    expect(suggestions).toEqual([
      { fromPersonId: 3, toPersonId: 1, amountPaise: 50000 },
      { fromPersonId: 4, toPersonId: 2, amountPaise: 29999 },
      { fromPersonId: 5, toPersonId: 1, amountPaise: 20000 },
      { fromPersonId: 4, toPersonId: 1, amountPaise: 1 },
    ]);
    expect(suggestions.length).toBeLessThanOrEqual(4);
    expect(settles(balances, suggestions)).toBe(true);
  });

  it('suggests nothing when everyone is settled, or when the group is empty', () => {
    expect(
      suggestSettlements(
        nets([
          [1, 0],
          [2, 0],
        ]),
      ),
    ).toEqual([]);
    expect(suggestSettlements([])).toEqual([]);
  });

  it('is deterministic: input order does not change the result', () => {
    const balances = nets([
      [5, -300],
      [1, 300],
      [3, -300],
      [2, 300],
    ]);
    expect(suggestSettlements(balances)).toEqual(suggestSettlements([...balances].reverse()));
    expect(suggestSettlements(balances)).toEqual([
      { fromPersonId: 3, toPersonId: 1, amountPaise: 300 },
      { fromPersonId: 5, toPersonId: 2, amountPaise: 300 },
    ]);
  });

  it('reconciles exactly for odd paise amounts', () => {
    const balances = nets([
      [1, 33334],
      [2, -33333],
      [3, -1],
      [4, 1],
      [5, -1],
    ]);
    expect(settles(balances, suggestSettlements(balances))).toBe(true);
  });

  it('refuses inconsistent balances that do not sum to zero', () => {
    expect(() =>
      suggestSettlements(
        nets([
          [1, 100],
          [2, -99],
        ]),
      ),
    ).toThrow(/do not sum to zero/);
  });
});
