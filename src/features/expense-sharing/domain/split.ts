import { FULL_PERCENT_BP, sumPaise, type Paise } from './money';

export type SplitMethod = 'equal' | 'exact' | 'percent' | 'shares';

export const SPLIT_METHOD_LABELS: Record<SplitMethod, string> = {
  equal: 'Equally',
  exact: 'Exact amounts',
  percent: 'Percentages',
  shares: 'Shares',
};

export const MAX_SHARES = 1000;

/**
 * One participant's input. `value` depends on the method:
 * - equal: ignored (null)
 * - exact: paise
 * - percent: basis points (100% = 10000)
 * - shares: a positive integer ratio
 */
export interface SplitEntry {
  personId: number;
  value: number | null;
}

export interface Allocation {
  personId: number;
  amountPaise: Paise;
}

/**
 * Splits `total` paise in proportion to integer `weights` without losing or creating a paise.
 *
 * Largest-remainder method, all in integers:
 * 1. Everyone gets floor(total × weight / sum(weights)).
 * 2. The few leftover paise (fewer than the number of people) go one each to the people with
 *    the largest remainders of that division.
 * 3. Ties go to the lower person id. Ids never change, so the same input always gives the
 *    same result, regardless of names or the order people were picked in.
 *
 * Requires: total >= 0, every weight >= 0 and a positive weight sum.
 */
export function allocateByWeight(
  total: Paise,
  entries: readonly { personId: number; weight: number }[],
): Allocation[] {
  const weightSum = entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (weightSum <= 0) {
    throw new Error('allocateByWeight needs a positive weight sum.');
  }
  const ordered = [...entries].sort((a, b) => a.personId - b.personId);
  const shares = ordered.map((entry) => {
    const product = total * entry.weight;
    return {
      personId: entry.personId,
      amountPaise: Math.floor(product / weightSum),
      remainder: product % weightSum,
    };
  });

  let leftover = total - sumPaise(shares.map((share) => share.amountPaise));
  const byRemainder = [...shares].sort(
    (a, b) => b.remainder - a.remainder || a.personId - b.personId,
  );
  for (const share of byRemainder) {
    if (leftover === 0) {
      break;
    }
    share.amountPaise += 1;
    leftover -= 1;
  }

  return shares.map(({ personId, amountPaise }) => ({ personId, amountPaise }));
}

export type SplitResult = { ok: true; allocations: Allocation[] } | { ok: false; reason: string };

/**
 * Turns split inputs into exact paise allocations that always sum to `total`, or explains
 * why the inputs don't reconcile. Only valid, already-parsed values reach this function.
 */
export function computeSplit(
  method: SplitMethod,
  total: Paise,
  entries: readonly SplitEntry[],
): SplitResult {
  if (entries.length === 0) {
    return { ok: false, reason: 'Choose at least one person to split with.' };
  }

  switch (method) {
    case 'equal':
      return {
        ok: true,
        allocations: allocateByWeight(
          total,
          entries.map((entry) => ({ personId: entry.personId, weight: 1 })),
        ),
      };

    case 'exact': {
      const allocations = entries.map((entry) => ({
        personId: entry.personId,
        amountPaise: entry.value ?? 0,
      }));
      const difference = total - sumPaise(allocations.map((a) => a.amountPaise));
      if (difference !== 0) {
        return { ok: false, reason: differenceReason(difference) };
      }
      return { ok: true, allocations };
    }

    case 'percent': {
      const sum = sumWeights(entries);
      if (sum !== FULL_PERCENT_BP) {
        return { ok: false, reason: 'Percentages must add up to exactly 100%.' };
      }
      return { ok: true, allocations: allocateByWeight(total, toWeights(entries)) };
    }

    case 'shares': {
      if (sumWeights(entries) <= 0) {
        return { ok: false, reason: 'Give at least one person a share.' };
      }
      return { ok: true, allocations: allocateByWeight(total, toWeights(entries)) };
    }
  }
}

function differenceReason(difference: Paise): string {
  return difference > 0
    ? 'The amounts add up to less than the total.'
    : 'The amounts add up to more than the total.';
}

function sumWeights(entries: readonly SplitEntry[]): number {
  return entries.reduce((sum, entry) => sum + (entry.value ?? 0), 0);
}

function toWeights(entries: readonly SplitEntry[]) {
  return entries.map((entry) => ({ personId: entry.personId, weight: entry.value ?? 0 }));
}
