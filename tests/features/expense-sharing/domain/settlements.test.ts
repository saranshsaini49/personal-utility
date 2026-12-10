import {
  computeBalances,
  previewSettlement,
  suggestSettlements,
} from '@/features/expense-sharing/domain/balances';
import { validateSettlement } from '@/features/expense-sharing/domain/validation/settlementValidation';

const p = (id: number, name: string, isSelf = false) => ({ id, name, isSelf, isArchived: false });
const PEOPLE = [p(1, 'Asha', true), p(2, 'Rahul'), p(3, 'Meera')];
// A paid ₹1000; B owes ₹600, C owes ₹400.
const PAID = [{ personId: 1, amountPaise: 100000 }];
const OWED = [
  { personId: 2, amountPaise: 60000 },
  { personId: 3, amountPaise: 40000 },
];
const nets = (
  sent: { personId: number; amountPaise: number }[],
  received: { personId: number; amountPaise: number }[],
) => computeBalances(PEOPLE, PAID, OWED, sent, received).map((b) => [b.person.id, b.netPaise]);
const sum = (rows: (string | number)[][]) => rows.reduce((t, [, n]) => t + Number(n), 0);

describe('balances with settlements', () => {
  it('partial payment reduces both positions and the suggestion shrinks', () => {
    const result = nets(
      [{ personId: 2, amountPaise: 25000 }],
      [{ personId: 1, amountPaise: 25000 }],
    );
    expect(result).toEqual([
      [1, 75000],
      [3, -40000],
      [2, -35000],
    ]);
    expect(sum(result)).toBe(0);
    expect(
      suggestSettlements(
        result.map(([personId, netPaise]) => ({
          personId: Number(personId),
          netPaise: Number(netPaise),
        })),
      ),
    ).toEqual([
      { fromPersonId: 3, toPersonId: 1, amountPaise: 40000 },
      { fromPersonId: 2, toPersonId: 1, amountPaise: 35000 },
    ]);
  });

  it('full settlement of everyone leaves no suggestions', () => {
    const result = nets(
      [
        { personId: 2, amountPaise: 60000 },
        { personId: 3, amountPaise: 40000 },
      ],
      [{ personId: 1, amountPaise: 100000 }],
    );
    expect(result.every(([, n]) => n === 0)).toBe(true);
  });

  it('a payment between two debtors moves debt between them without changing the total', () => {
    // Meera pays Rahul ₹100: Meera owes less to the group, Rahul owes more.
    const result = nets(
      [{ personId: 3, amountPaise: 10000 }],
      [{ personId: 2, amountPaise: 10000 }],
    );
    expect(result).toEqual([
      [1, 100000],
      [3, -30000],
      [2, -70000],
    ]);
    expect(sum(result)).toBe(0);
  });

  it('overpayment turns the payer into a creditor and the recipient into a debtor', () => {
    // Rahul pays Asha ₹1,100 though he owes ₹600; Asha was owed ₹1,000.
    const result = nets(
      [{ personId: 2, amountPaise: 110000 }],
      [{ personId: 1, amountPaise: 110000 }],
    );
    expect(result).toEqual([
      [1, -10000],
      [3, -40000],
      [2, 50000],
    ]);
    expect(sum(result)).toBe(0);
  });
});

describe('previewSettlement', () => {
  const balances = [
    { personId: 1, netPaise: 100000 },
    { personId: 2, netPaise: -60000 },
    { personId: 3, netPaise: -40000 },
  ];

  it('classifies partial, exact and over payments', () => {
    expect(
      previewSettlement(balances, { fromPersonId: 2, toPersonId: 1, amountPaise: 20000 }).payer,
    ).toMatchObject({ afterPaise: -40000, change: 'reduces' });
    const exact = previewSettlement(balances, {
      fromPersonId: 2,
      toPersonId: 1,
      amountPaise: 60000,
    });
    expect(exact.payer).toMatchObject({ afterPaise: 0, change: 'settles' });
    expect(exact.recipient).toMatchObject({ afterPaise: 40000, change: 'reduces' });
    const over = previewSettlement(balances, {
      fromPersonId: 2,
      toPersonId: 1,
      amountPaise: 110000,
    });
    expect(over.payer).toMatchObject({
      beforePaise: -60000,
      afterPaise: 50000,
      change: 'reverses',
    });
    expect(over.recipient).toMatchObject({
      beforePaise: 100000,
      afterPaise: -10000,
      change: 'reverses',
    });
    // Money is conserved: the payer gains exactly what the recipient loses.
    expect(over.payer.afterPaise - over.payer.beforePaise).toBe(
      over.recipient.beforePaise - over.recipient.afterPaise,
    );
  });

  it('previews an edit by removing the original payment first', () => {
    // Current nets already include Rahul -> Asha ₹200; editing it to ₹600.
    const withOld = [
      { personId: 1, netPaise: 80000 },
      { personId: 2, netPaise: -40000 },
      { personId: 3, netPaise: -40000 },
    ];
    const result = previewSettlement(
      withOld,
      { fromPersonId: 2, toPersonId: 1, amountPaise: 60000 },
      { fromPersonId: 2, toPersonId: 1, amountPaise: 20000 },
    );
    expect(result.payer).toMatchObject({ beforePaise: -60000, afterPaise: 0 });
    expect(result.recipient).toMatchObject({ beforePaise: 100000, afterPaise: 40000 });
  });
});

describe('validateSettlement', () => {
  const base = {
    fromPersonId: 2,
    toPersonId: 1,
    amount: '600.50',
    date: '2026-03-04',
    notes: ' UPI ',
  };

  it('accepts any two different people and converts to integer paise', () => {
    expect(validateSettlement(base)).toEqual({
      ok: true,
      value: {
        fromPersonId: 2,
        toPersonId: 1,
        amountPaise: 60050,
        date: '2026-03-04',
        notes: 'UPI',
      },
    });
  });

  it('rejects self-payments, missing people and bad amounts', () => {
    const errors = (values: Partial<typeof base> & Record<string, unknown>) => {
      const result = validateSettlement({ ...base, ...values } as typeof base);
      return result.ok ? {} : result.errors;
    };
    expect(errors({ toPersonId: 2 }).to).toMatch(/cannot pay themselves/);
    expect(errors({ fromPersonId: null as unknown as number }).from).toBe('Choose who paid.');
    expect(errors({ amount: '0' }).amount).toBe('The amount must be more than ₹0.');
    expect(errors({ amount: '1.234' }).amount).toMatch(/up to 2 decimals/);
  });
});
