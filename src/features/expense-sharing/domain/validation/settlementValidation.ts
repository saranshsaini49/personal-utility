import { isIsoDate } from '../dates';
import type { IsoDate } from '../models/group';
import type { SettlementDetails, SettlementInput } from '../models/settlement';
import { formatRupees, MAX_AMOUNT_PAISE, paiseToInput, parseRupees } from '../money';

import type { ValidationResult } from './sharingValidation';

export const SETTLEMENT_NOTES_MAX = 300;

export interface SettlementFormValues {
  fromPersonId: number | null;
  toPersonId: number | null;
  amount: string;
  date: IsoDate;
  notes: string;
}

export type SettlementFormErrors = Partial<
  Record<'from' | 'to' | 'amount' | 'date' | 'notes', string>
>;

export function emptySettlementForm(
  today: IsoDate,
  prefill: {
    fromPersonId?: number | null;
    toPersonId?: number | null;
    amountPaise?: number | null;
  } = {},
): SettlementFormValues {
  return {
    fromPersonId: prefill.fromPersonId ?? null,
    toPersonId: prefill.toPersonId ?? null,
    amount: prefill.amountPaise ? paiseToInput(prefill.amountPaise) : '',
    date: today,
    notes: '',
  };
}

export function toSettlementFormValues(settlement: SettlementDetails): SettlementFormValues {
  return {
    fromPersonId: settlement.from.id,
    toPersonId: settlement.to.id,
    amount: paiseToInput(settlement.amountPaise),
    date: settlement.date,
    notes: settlement.notes ?? '',
  };
}

/** Positive paise within the limit, or null. */
export function parseSettlementAmount(text: string): number | null {
  const value = parseRupees(text);
  return value !== null && value > 0 && value <= MAX_AMOUNT_PAISE ? value : null;
}

export function validateSettlement(
  values: SettlementFormValues,
): ValidationResult<SettlementInput, SettlementFormErrors> {
  const errors: SettlementFormErrors = {};
  if (values.fromPersonId === null) {
    errors.from = 'Choose who paid.';
  }
  if (values.toPersonId === null) {
    errors.to = 'Choose who received the money.';
  } else if (values.toPersonId === values.fromPersonId) {
    errors.to = 'Someone cannot pay themselves. Choose a different person.';
  }

  const amount = parseSettlementAmount(values.amount);
  if (amount === null) {
    const parsed = parseRupees(values.amount);
    errors.amount =
      values.amount.trim() === ''
        ? 'Enter the amount paid.'
        : parsed === null
          ? 'Use a number with up to 2 decimals, like 600.50'
          : parsed <= 0
            ? 'The amount must be more than ₹0.'
            : `The amount can be at most ${formatRupees(MAX_AMOUNT_PAISE)}.`;
  }
  if (!isIsoDate(values.date)) {
    errors.date = 'Choose the payment date.';
  }
  const notes = values.notes.trim();
  if (notes.length > SETTLEMENT_NOTES_MAX) {
    errors.notes = `Keep notes under ${SETTLEMENT_NOTES_MAX} characters.`;
  }

  if (Object.keys(errors).length > 0 || amount === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      fromPersonId: values.fromPersonId!,
      toPersonId: values.toPersonId!,
      amountPaise: amount,
      date: values.date,
      notes: notes.length > 0 ? notes : null,
    },
  };
}
