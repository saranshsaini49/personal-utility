import {
  formatPercent,
  formatRupees,
  MAX_AMOUNT_PAISE,
  paiseToInput,
  parsePercent,
  parseRupees,
  sumPaise,
} from '@/features/expense-sharing/domain/money';
import {
  allocateByWeight,
  computeSplit,
  type Allocation,
} from '@/features/expense-sharing/domain/split';
import {
  previewExpense,
  validateExpense,
  type ExpenseFormValues,
} from '@/features/expense-sharing/domain/validation/expenseValidation';

const amounts = (allocations: Allocation[]) => allocations.map((a) => a.amountPaise);
const total = (allocations: Allocation[]) => sumPaise(amounts(allocations));
const people = (...ids: number[]) => ids.map((personId) => ({ personId, value: null }));

describe('parseRupees: text to integer paise', () => {
  it.each([
    ['1250', 125000],
    ['1250.5', 125050],
    ['1250.50', 125050],
    ['0.05', 5],
    ['0.5', 50],
    ['1,25,000', 12500000],
    ['  ₹99.99 ', 9999],
    ['007', 700],
    ['12.', 1200],
  ])('parses %p as %p paise', (text, paise) => {
    expect(parseRupees(text)).toBe(paise);
  });

  it.each(['', '  ', 'abc', '-5', '1.234', '1.2.3', '.5', '1e3', '12,5a', '₹', '+3'])(
    'rejects %p',
    (text) => {
      expect(parseRupees(text)).toBeNull();
    },
  );

  it('never produces a fraction of a paisa (no floating-point drift)', () => {
    // 0.1 + 0.2 style inputs must stay exact integers.
    for (const text of ['0.10', '0.20', '0.30', '1.15', '2.675', '19.99']) {
      const value = parseRupees(text);
      if (value !== null) {
        expect(Number.isInteger(value)).toBe(true);
      }
    }
    expect(sumPaise([parseRupees('0.10')!, parseRupees('0.20')!])).toBe(parseRupees('0.30'));
  });

  it('caps the length so values stay far below 2^53', () => {
    expect(parseRupees('99999999.99')).toBe(9999999999);
    expect(parseRupees('999999999')).toBeNull();
  });
});

describe('formatting', () => {
  it('formats paise as rupees with Indian grouping and two decimals', () => {
    expect(formatRupees(0)).toBe('₹0.00');
    expect(formatRupees(5)).toBe('₹0.05');
    expect(formatRupees(125050)).toBe('₹1,250.50');
    expect(formatRupees(12345678900)).toBe('₹12,34,56,789.00');
    expect(formatRupees(MAX_AMOUNT_PAISE)).toBe('₹1,00,00,000.00');
    expect(formatRupees(-1500)).toBe('-₹15.00');
  });

  it('round-trips amounts through the edit field', () => {
    for (const paise of [1, 50, 100, 125050, MAX_AMOUNT_PAISE]) {
      expect(parseRupees(paiseToInput(paise))).toBe(paise);
    }
  });

  it('parses and formats percentages as integer basis points', () => {
    expect(parsePercent('12.5')).toBe(1250);
    expect(parsePercent('33.33')).toBe(3333);
    expect(parsePercent('100')).toBe(10000);
    expect(parsePercent('100.01')).toBeNull();
    expect(parsePercent('12.345')).toBeNull();
    expect(parsePercent('-1')).toBeNull();
    expect(formatPercent(1250)).toBe('12.5%');
    expect(formatPercent(3333)).toBe('33.33%');
    expect(formatPercent(10000)).toBe('100%');
  });
});

describe('allocateByWeight: largest remainder, integers only', () => {
  it('splits 1 paisa between 3 people: one gets it, by lowest id', () => {
    const result = allocateByWeight(1, [
      { personId: 7, weight: 1 },
      { personId: 3, weight: 1 },
      { personId: 5, weight: 1 },
    ]);
    expect(result).toEqual([
      { personId: 3, amountPaise: 1 },
      { personId: 5, amountPaise: 0 },
      { personId: 7, amountPaise: 0 },
    ]);
  });

  it('gives leftover paise to the largest remainders before breaking ties by id', () => {
    // 100 by 1:1:1 -> 33.33 each, remainder 1 -> lowest id.
    expect(
      amounts(
        allocateByWeight(
          100,
          [1, 2, 3].map((personId) => ({ personId, weight: 1 })),
        ),
      ),
    ).toEqual([34, 33, 33]);
    // 10 by 1:2 -> 3.33 / 6.67: the larger remainder (person 2) gets the extra paisa.
    expect(
      amounts(
        allocateByWeight(10, [
          { personId: 1, weight: 1 },
          { personId: 2, weight: 2 },
        ]),
      ),
    ).toEqual([3, 7]);
  });

  it('is deterministic regardless of input order', () => {
    const entries = [
      { personId: 9, weight: 3 },
      { personId: 2, weight: 1 },
      { personId: 4, weight: 3 },
    ];
    const a = allocateByWeight(1001, entries);
    const b = allocateByWeight(1001, [...entries].reverse());
    expect(a).toEqual(b);
  });

  it('always reconciles exactly, across many totals and ratios', () => {
    const ratios = [[1, 1, 1], [1, 2], [3, 3, 1], [1, 1, 1, 1, 1, 1, 1], [7, 13, 1000], [10000]];
    for (const ratio of ratios) {
      for (const amount of [1, 2, 7, 99, 100, 101, 999_999, MAX_AMOUNT_PAISE]) {
        const entries = ratio.map((weight, index) => ({ personId: index + 1, weight }));
        const result = allocateByWeight(amount, entries);
        expect(total(result)).toBe(amount);
        expect(result.every((a) => Number.isInteger(a.amountPaise) && a.amountPaise >= 0)).toBe(
          true,
        );
      }
    }
  });

  it('handles the largest amount with the largest weights without precision loss', () => {
    const result = allocateByWeight(MAX_AMOUNT_PAISE, [
      { personId: 1, weight: 9999 },
      { personId: 2, weight: 1 },
    ]);
    expect(result).toEqual([
      { personId: 1, amountPaise: 999_900_000 },
      { personId: 2, amountPaise: 100_000 },
    ]);
  });
});

describe('computeSplit', () => {
  it('equal: ₹1000 between 3 people', () => {
    const result = computeSplit('equal', 100000, people(1, 2, 3));
    expect(result.ok && amounts(result.allocations)).toEqual([33334, 33333, 33333]);
  });

  it('exact: must match the total exactly, with no rounding', () => {
    const ok = computeSplit('exact', 1000, [
      { personId: 1, value: 600 },
      { personId: 2, value: 400 },
    ]);
    expect(ok.ok && amounts(ok.allocations)).toEqual([600, 400]);
    expect(computeSplit('exact', 1000, [{ personId: 1, value: 999 }])).toEqual({
      ok: false,
      reason: 'The amounts add up to less than the total.',
    });
    expect(computeSplit('exact', 1000, [{ personId: 1, value: 1001 }]).ok).toBe(false);
  });

  it('percent: decimal percentages must reach exactly 100% and reconcile', () => {
    const result = computeSplit('percent', 100000, [
      { personId: 1, value: 3333 },
      { personId: 2, value: 3333 },
      { personId: 3, value: 3334 },
    ]);
    expect(result.ok && amounts(result.allocations)).toEqual([33330, 33330, 33340]);

    const odd = computeSplit('percent', 101, [
      { personId: 1, value: 1250 },
      { personId: 2, value: 8750 },
    ]);
    expect(odd.ok && total(odd.allocations)).toBe(101);
    expect(computeSplit('percent', 100, [{ personId: 1, value: 9999 }])).toEqual({
      ok: false,
      reason: 'Percentages must add up to exactly 100%.',
    });
  });

  it('shares: uneven integer ratios reconcile', () => {
    const result = computeSplit('shares', 1000, [
      { personId: 1, value: 2 },
      { personId: 2, value: 1 },
      { personId: 3, value: 4 },
    ]);
    // 1000 * 2/7 = 285.71, * 1/7 = 142.86, * 4/7 = 571.43 -> extra paisa to person 2.
    expect(result.ok && amounts(result.allocations)).toEqual([286, 143, 571]);
  });

  it('requires at least one participant', () => {
    expect(computeSplit('equal', 100, [])).toEqual({
      ok: false,
      reason: 'Choose at least one person to split with.',
    });
  });
});

describe('validateExpense and previewExpense', () => {
  const base: ExpenseFormValues = {
    description: ' Dinner ',
    amount: '1000',
    date: '2026-03-02',
    notes: '',
    payerIds: [1],
    payerAmounts: {},
    splitMethod: 'equal',
    participantIds: [1, 2, 3],
    splitValues: {},
  };

  it('produces a balanced input with a single payer covering the total', () => {
    const result = validateExpense(base);
    expect(result).toEqual({
      ok: true,
      value: {
        description: 'Dinner',
        amountPaise: 100000,
        date: '2026-03-02',
        notes: null,
        splitMethod: 'equal',
        payers: [{ personId: 1, amountPaise: 100000 }],
        participants: [
          { personId: 1, amountPaise: 33334, splitValue: null },
          { personId: 2, amountPaise: 33333, splitValue: null },
          { personId: 3, amountPaise: 33333, splitValue: null },
        ],
      },
    });
  });

  it('reports multiple payers who do not cover the total, live and on save', () => {
    const values = { ...base, payerIds: [1, 2], payerAmounts: { 1: '600', 2: '300' } };

    expect(previewExpense(values).payerDifference).toBe(10000);
    const result = validateExpense(values);
    expect(result.ok ? null : result.errors.payers).toBe(
      'Contributions must add up to ₹1,000.00: ₹100.00 still to cover.',
    );
    expect(
      previewExpense({ ...values, payerAmounts: { 1: '700', 2: '400' } }).payerDifference,
    ).toBe(-10000);
  });

  it('flags missing payer amounts and per-person split errors', () => {
    const result = validateExpense({
      ...base,
      payerIds: [1, 2],
      payerAmounts: { 1: '1000' },
      splitMethod: 'shares',
      splitValues: { 1: '1', 2: '0', 3: 'x' },
    });
    expect(result.ok ? null : result.errors).toMatchObject({
      payerAmounts: { 2: 'Enter how much they paid' },
      splitValues: { 2: 'Enter 1 to 1000', 3: 'Enter a whole number, like 1 or 2' },
    });
  });

  it('rejects zero, over-precise and over-limit amounts', () => {
    const errorFor = (amount: string) => {
      const result = validateExpense({ ...base, amount });
      return result.ok ? null : result.errors.amount;
    };
    expect(errorFor('')).toBe('Enter the total amount.');
    expect(errorFor('0')).toBe('The amount must be more than ₹0.');
    expect(errorFor('10.005')).toBe('Use a number with up to 2 decimals, like 1250.50');
    expect(errorFor('10000000.01')).toBe('The amount can be at most ₹1,00,00,000.00.');
    expect(errorFor('10000000')).toBeNull();
  });

  it('keeps entered split values so edits show exactly what was typed', () => {
    const result = validateExpense({
      ...base,
      amount: '101',
      splitMethod: 'percent',
      participantIds: [1, 2],
      splitValues: { 1: '12.5', 2: '87.5' },
    });
    expect(result.ok && result.value.participants).toEqual([
      { personId: 1, amountPaise: 1263, splitValue: 1250 },
      { personId: 2, amountPaise: 8837, splitValue: 8750 },
    ]);
  });

  it('explains an exact split that does not add up', () => {
    const result = validateExpense({
      ...base,
      splitMethod: 'exact',
      participantIds: [1, 2],
      splitValues: { 1: '400', 2: '500' },
    });
    expect(result.ok ? null : result.errors.split).toBe(
      'Amounts must add up to ₹1,000.00: ₹100.00 still to assign.',
    );
  });
});
