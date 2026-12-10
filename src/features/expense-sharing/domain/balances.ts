import type { PersonSummary } from './models/person';
import { compareForDisplay } from './models/person';
import { sumPaise, type Paise } from './money';

/**
 * Balances are always derived from expense and settlement rows, never stored.
 * net = paid - owed + settlements sent - settlements received.
 * Positive means the group owes this person, negative means they owe.
 */
export interface PersonBalance {
  person: PersonSummary;
  /** Paid on expenses. */
  paidPaise: Paise;
  /** Their share of expenses. */
  owedPaise: Paise;
  /** Recorded payments they made to others. */
  sentPaise: Paise;
  /** Recorded payments they received. */
  receivedPaise: Paise;
  netPaise: Paise;
}

export interface PersonAmount {
  personId: number;
  amountPaise: Paise;
}

/** A recommended payment. Nothing is recorded; settlements are a later phase. */
export interface SettlementSuggestion {
  fromPersonId: number;
  toPersonId: number;
  amountPaise: Paise;
}

/**
 * One row per person who is a member or appears on any expense (including archived people).
 * Ordered self first, then by name.
 */
function totalsById(rows: readonly PersonAmount[]): Map<number, Paise> {
  const totals = new Map<number, Paise>();
  for (const row of rows) {
    totals.set(row.personId, (totals.get(row.personId) ?? 0) + row.amountPaise);
  }
  return totals;
}

export function computeBalances(
  people: readonly PersonSummary[],
  paid: readonly PersonAmount[],
  owed: readonly PersonAmount[],
  sent: readonly PersonAmount[] = [],
  received: readonly PersonAmount[] = [],
): PersonBalance[] {
  const [paidById, owedById, sentById, receivedById] = [paid, owed, sent, received].map(totalsById);
  return [...people].sort(compareForDisplay).map((person) => {
    const paidPaise = paidById!.get(person.id) ?? 0;
    const owedPaise = owedById!.get(person.id) ?? 0;
    const sentPaise = sentById!.get(person.id) ?? 0;
    const receivedPaise = receivedById!.get(person.id) ?? 0;
    return {
      person,
      paidPaise,
      owedPaise,
      sentPaise,
      receivedPaise,
      netPaise: paidPaise - owedPaise + sentPaise - receivedPaise,
    };
  });
}

/**
 * Greedy settlement: repeatedly match the person owed the most with the person who owes the
 * most, and settle the smaller of the two amounts. Every step zeroes at least one person, so
 * there are at most (people with a non-zero balance - 1) payments, nobody pays themselves,
 * and every amount is an exact integer number of paise.
 *
 * Deterministic: ties on amount are broken by the lower person id.
 * Throws if the nets do not sum to zero (which would mean the expense data is inconsistent).
 */
export function suggestSettlements(
  balances: readonly { personId: number; netPaise: Paise }[],
): SettlementSuggestion[] {
  if (sumPaise(balances.map((b) => b.netPaise)) !== 0) {
    throw new Error('Balances do not sum to zero.');
  }
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ personId: b.personId, amount: b.netPaise }));
  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ personId: b.personId, amount: -b.netPaise }));
  const byLargest = (
    a: { personId: number; amount: number },
    b: { personId: number; amount: number },
  ) => b.amount - a.amount || a.personId - b.personId;

  const suggestions: SettlementSuggestion[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byLargest);
    debtors.sort(byLargest);
    const creditor = creditors[0]!;
    const debtor = debtors[0]!;
    const amount = Math.min(creditor.amount, debtor.amount);
    suggestions.push({
      fromPersonId: debtor.personId,
      toPersonId: creditor.personId,
      amountPaise: amount,
    });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) {
      creditors.shift();
    }
    if (debtor.amount === 0) {
      debtors.shift();
    }
  }
  return suggestions;
}

export interface GroupBalances {
  /** Number of expenses the balances are based on. */
  expenseCount: number;
  /** Number of recorded settlements included. */
  settlementCount: number;
  balances: PersonBalance[];
  suggestions: SettlementSuggestion[];
}

export interface BalanceInputs {
  paid: readonly PersonAmount[];
  owed: readonly PersonAmount[];
  sent: readonly PersonAmount[];
  received: readonly PersonAmount[];
  expenseCount: number;
  settlementCount: number;
}

export function buildGroupBalances(
  people: readonly PersonSummary[],
  { paid, owed, sent, received, expenseCount, settlementCount }: BalanceInputs,
): GroupBalances {
  const balances = computeBalances(people, paid, owed, sent, received);
  return {
    expenseCount,
    settlementCount,
    balances,
    suggestions: suggestSettlements(
      balances.map((b) => ({ personId: b.person.id, netPaise: b.netPaise })),
    ),
  };
}

export type PositionChange = 'settles' | 'reduces' | 'reverses' | 'increases' | 'unchanged';

export interface PersonImpact {
  personId: number;
  beforePaise: Paise;
  afterPaise: Paise;
  change: PositionChange;
}

function describeChange(before: Paise, after: Paise): PositionChange {
  if (before === after) {
    return 'unchanged';
  }
  if (after === 0) {
    return 'settles';
  }
  if (before !== 0 && Math.sign(before) !== Math.sign(after)) {
    return 'reverses';
  }
  return Math.abs(after) < Math.abs(before) ? 'reduces' : 'increases';
}

/**
 * Effect of recording a payment of `amount` from `fromId` to `toId` on their nets.
 * The payer's net goes up by `amount` and the recipient's goes down by the same amount, so
 * the group total is unchanged: no money is created or lost. Works for any amount, including
 * overpayments and payments in the "wrong" direction.
 *
 * `excludeSettlement` removes an existing settlement first, for previewing an edit.
 */
export function previewSettlement(
  balances: readonly { personId: number; netPaise: Paise }[],
  payment: { fromPersonId: number; toPersonId: number; amountPaise: Paise },
  excludeSettlement?: { fromPersonId: number; toPersonId: number; amountPaise: Paise },
): { payer: PersonImpact; recipient: PersonImpact } {
  const net = (id: number) => {
    let value = balances.find((b) => b.personId === id)?.netPaise ?? 0;
    if (excludeSettlement) {
      if (id === excludeSettlement.fromPersonId) value -= excludeSettlement.amountPaise;
      if (id === excludeSettlement.toPersonId) value += excludeSettlement.amountPaise;
    }
    return value;
  };
  const payerBefore = net(payment.fromPersonId);
  const recipientBefore = net(payment.toPersonId);
  const payerAfter = payerBefore + payment.amountPaise;
  const recipientAfter = recipientBefore - payment.amountPaise;
  return {
    payer: {
      personId: payment.fromPersonId,
      beforePaise: payerBefore,
      afterPaise: payerAfter,
      change: describeChange(payerBefore, payerAfter),
    },
    recipient: {
      personId: payment.toPersonId,
      beforePaise: recipientBefore,
      afterPaise: recipientAfter,
      change: describeChange(recipientBefore, recipientAfter),
    },
  };
}
