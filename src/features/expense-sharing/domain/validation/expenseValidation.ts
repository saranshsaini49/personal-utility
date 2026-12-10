import { isIsoDate } from '../dates';
import type { ExpenseDetails, ExpenseInput } from '../models/expense';
import type { IsoDate } from '../models/group';
import {
  formatRupees,
  MAX_AMOUNT_PAISE,
  paiseToInput,
  parsePercent,
  parseRupees,
  percentToInput,
  sumPaise,
  type Paise,
} from '../money';
import { computeSplit, MAX_SHARES, type Allocation, type SplitMethod } from '../split';

import type { ValidationResult } from './sharingValidation';

export const EXPENSE_LIMITS = {
  descriptionMaxLength: 80,
  notesMaxLength: 500,
} as const;

/** Raw form state. Amounts and split values are text as typed; ids are group members. */
export interface ExpenseFormValues {
  description: string;
  amount: string;
  date: IsoDate;
  notes: string;
  payerIds: number[];
  /** Only used when there is more than one payer. */
  payerAmounts: Record<number, string>;
  splitMethod: SplitMethod;
  participantIds: number[];
  /** Per participant: rupees (exact), percent (percent) or shares (shares). Unused for equal. */
  splitValues: Record<number, string>;
}

export interface ExpenseFormErrors {
  description?: string;
  amount?: string;
  date?: string;
  notes?: string;
  /** Problem with the payers as a whole, e.g. contributions don't add up. */
  payers?: string;
  payerAmounts?: Record<number, string>;
  /** Problem with the split as a whole, e.g. percentages don't reach 100%. */
  split?: string;
  splitValues?: Record<number, string>;
}

/** Live state shown while the user types. Every number is exact integer paise. */
export interface ExpensePreview {
  totalPaise: Paise | null;
  /** Contributions per payer (the full total when there is one payer). */
  payerAmounts: Allocation[];
  /** total - contributions; 0 when they reconcile. Null until the total is valid. */
  payerDifference: Paise | null;
  /** Per participant share, when the split reconciles. */
  allocations: Allocation[] | null;
  /** For exact/percent: how much of the total has been assigned so far. */
  assignedPaise: Paise | null;
  /** For percent: assigned basis points so far. */
  assignedPercentBp: number | null;
  splitProblem: string | null;
}

export function emptyExpenseForm(
  selfId: number,
  memberIds: number[],
  today: IsoDate,
): ExpenseFormValues {
  return {
    description: '',
    amount: '',
    date: today,
    notes: '',
    payerIds: [selfId],
    payerAmounts: {},
    splitMethod: 'equal',
    participantIds: [...memberIds],
    splitValues: {},
  };
}

/** Pre-fills the form from a saved expense so editing shows exactly what was entered. */
export function toExpenseFormValues(expense: ExpenseDetails): ExpenseFormValues {
  const payerAmounts: Record<number, string> = {};
  for (const payer of expense.payers) {
    payerAmounts[payer.person.id] = paiseToInput(payer.amountPaise);
  }
  const splitValues: Record<number, string> = {};
  for (const participant of expense.participants) {
    const value = participant.splitValue;
    if (value === null) {
      continue;
    }
    splitValues[participant.person.id] =
      expense.splitMethod === 'exact'
        ? paiseToInput(value)
        : expense.splitMethod === 'percent'
          ? percentToInput(value)
          : String(value);
  }
  return {
    description: expense.description,
    amount: paiseToInput(expense.amountPaise),
    date: expense.date,
    notes: expense.notes ?? '',
    payerIds: expense.payers.map((payer) => payer.person.id),
    payerAmounts,
    splitMethod: expense.splitMethod,
    participantIds: expense.participants.map((participant) => participant.person.id),
    splitValues,
  };
}

/** Parses the total. Null if missing, malformed, zero or above the limit. */
function parseTotal(text: string): Paise | null {
  const value = parseRupees(text);
  return value !== null && value > 0 && value <= MAX_AMOUNT_PAISE ? value : null;
}

type ParsedValue = { value: number } | { error: string };

function parseSplitValue(method: SplitMethod, text: string): ParsedValue {
  const trimmed = text.trim();
  switch (method) {
    case 'equal':
      return { value: 0 };
    case 'exact': {
      const value = trimmed === '' ? null : parseRupees(trimmed);
      if (value === null) {
        return { error: 'Enter an amount, like 250.50' };
      }
      return value > 0 ? { value } : { error: 'Enter more than ₹0, or untick them' };
    }
    case 'percent': {
      const value = trimmed === '' ? null : parsePercent(trimmed);
      if (value === null) {
        return { error: 'Enter 0.01 to 100, up to 2 decimals' };
      }
      return value > 0 ? { value } : { error: 'Enter more than 0%, or untick them' };
    }
    case 'shares': {
      if (!/^\d+$/.test(trimmed)) {
        return { error: 'Enter a whole number, like 1 or 2' };
      }
      const value = Number(trimmed);
      if (value < 1 || value > MAX_SHARES) {
        return { error: `Enter 1 to ${MAX_SHARES}` };
      }
      return { value };
    }
  }
}

function parsePayerAmounts(values: ExpenseFormValues, total: Paise | null) {
  const errors: Record<number, string> = {};
  if (values.payerIds.length === 1 && total !== null) {
    return { amounts: [{ personId: values.payerIds[0]!, amountPaise: total }], errors };
  }
  const amounts: Allocation[] = [];
  for (const personId of values.payerIds) {
    const text = (values.payerAmounts[personId] ?? '').trim();
    const value = text === '' ? null : parseRupees(text);
    if (value === null || value <= 0) {
      errors[personId] =
        value === 0 ? 'Enter more than ₹0, or untick them' : 'Enter how much they paid';
    } else {
      amounts.push({ personId, amountPaise: value });
    }
  }
  return { amounts, errors };
}

function parseSplitValues(values: ExpenseFormValues) {
  const errors: Record<number, string> = {};
  const entries: { personId: number; value: number | null }[] = [];
  for (const personId of values.participantIds) {
    if (values.splitMethod === 'equal') {
      entries.push({ personId, value: null });
      continue;
    }
    const parsed = parseSplitValue(values.splitMethod, values.splitValues[personId] ?? '');
    if ('error' in parsed) {
      errors[personId] = parsed.error;
    } else {
      entries.push({ personId, value: parsed.value });
    }
  }
  return { entries, errors };
}

/** Computes everything the form shows live. Never throws for any input. */
export function previewExpense(values: ExpenseFormValues): ExpensePreview {
  const totalPaise = parseTotal(values.amount);
  const payers = parsePayerAmounts(values, totalPaise);
  const split = parseSplitValues(values);

  const payerDifference =
    totalPaise === null ? null : totalPaise - sumPaise(payers.amounts.map((p) => p.amountPaise));

  const assignedPaise =
    values.splitMethod === 'exact' ? sumPaise(split.entries.map((e) => e.value ?? 0)) : null;
  const assignedPercentBp =
    values.splitMethod === 'percent' ? sumPaise(split.entries.map((e) => e.value ?? 0)) : null;

  let allocations: Allocation[] | null = null;
  let splitProblem: string | null = null;
  if (values.participantIds.length === 0) {
    splitProblem = 'Choose at least one person to split with.';
  } else if (totalPaise !== null && Object.keys(split.errors).length === 0) {
    const result = computeSplit(values.splitMethod, totalPaise, split.entries);
    if (result.ok) {
      allocations = result.allocations;
    } else {
      splitProblem = result.reason;
    }
  }

  return {
    totalPaise,
    payerAmounts: payers.amounts,
    payerDifference,
    allocations,
    assignedPaise,
    assignedPercentBp,
    splitProblem,
  };
}

/** Human summary of a payer mismatch, e.g. "₹50.00 still to cover". */
export function describeDifference(difference: Paise): string {
  return difference > 0
    ? `${formatRupees(difference)} still to cover`
    : `${formatRupees(-difference)} too much`;
}

export function validateExpense(
  values: ExpenseFormValues,
): ValidationResult<ExpenseInput, ExpenseFormErrors> {
  const errors: ExpenseFormErrors = {};
  const description = values.description.trim().replace(/\s+/g, ' ');
  const notes = values.notes.trim();

  if (description.length === 0) {
    errors.description = 'Describe the expense, e.g. Dinner.';
  } else if (description.length > EXPENSE_LIMITS.descriptionMaxLength) {
    errors.description = `Keep it under ${EXPENSE_LIMITS.descriptionMaxLength} characters.`;
  }
  if (notes.length > EXPENSE_LIMITS.notesMaxLength) {
    errors.notes = `Keep notes under ${EXPENSE_LIMITS.notesMaxLength} characters.`;
  }
  if (!isIsoDate(values.date)) {
    errors.date = 'Choose the date of the expense.';
  }

  const total = parseTotal(values.amount);
  if (total === null) {
    const parsed = parseRupees(values.amount);
    errors.amount =
      values.amount.trim() === ''
        ? 'Enter the total amount.'
        : parsed === null
          ? 'Use a number with up to 2 decimals, like 1250.50'
          : parsed <= 0
            ? 'The amount must be more than ₹0.'
            : `The amount can be at most ${formatRupees(MAX_AMOUNT_PAISE)}.`;
  }

  const payers = parsePayerAmounts(values, total);
  if (values.payerIds.length === 0) {
    errors.payers = 'Choose who paid.';
  } else if (Object.keys(payers.errors).length > 0) {
    errors.payerAmounts = payers.errors;
  } else if (total !== null) {
    const difference = total - sumPaise(payers.amounts.map((p) => p.amountPaise));
    if (difference !== 0) {
      errors.payers = `Contributions must add up to ${formatRupees(total)}: ${describeDifference(difference)}.`;
    }
  }

  const split = parseSplitValues(values);
  let allocations: Allocation[] | null = null;
  if (values.participantIds.length === 0) {
    errors.split = 'Choose at least one person to split with.';
  } else if (Object.keys(split.errors).length > 0) {
    errors.splitValues = split.errors;
  } else if (total !== null) {
    const result = computeSplit(values.splitMethod, total, split.entries);
    if (result.ok) {
      allocations = result.allocations;
    } else {
      errors.split =
        values.splitMethod === 'exact'
          ? `Amounts must add up to ${formatRupees(total)}: ${describeDifference(
              total - sumPaise(split.entries.map((e) => e.value ?? 0)),
            ).replace('to cover', 'to assign')}.`
          : result.reason;
    }
  }

  if (Object.keys(errors).length > 0 || total === null || allocations === null) {
    return { ok: false, errors };
  }

  const splitValueById = new Map(split.entries.map((entry) => [entry.personId, entry.value]));
  return {
    ok: true,
    value: {
      description,
      amountPaise: total,
      date: values.date,
      notes: notes.length > 0 ? notes : null,
      splitMethod: values.splitMethod,
      payers: payers.amounts,
      participants: allocations.map((allocation) => ({
        ...allocation,
        splitValue:
          values.splitMethod === 'equal' ? null : (splitValueById.get(allocation.personId) ?? null),
      })),
    },
  };
}
