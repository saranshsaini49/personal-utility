import { formatRupees, MAX_AMOUNT_PAISE, parseRupees, type Paise } from '@/shared/money';

export type AmountResult = { ok: true; value: Paise } | { ok: false; error: string };

/**
 * Parses a rupee amount typed by the user into integer paise, straight from the text: "125.50"
 * becomes 12550 without ever being a floating-point number. Must be ₹0.01 to ₹1 crore.
 */
export function parseAmount(text: string): AmountResult {
  if (text.trim() === '') {
    return { ok: false, error: 'Enter an amount.' };
  }
  const value = parseRupees(text);
  if (value === null) {
    return { ok: false, error: 'Use a number with up to 2 decimals, like 125.50' };
  }
  if (value <= 0) {
    return { ok: false, error: 'The amount must be more than ₹0.' };
  }
  if (value > MAX_AMOUNT_PAISE) {
    return { ok: false, error: `The amount can be at most ${formatRupees(MAX_AMOUNT_PAISE)}.` };
  }
  return { ok: true, value };
}

/** The parsed amount for a live preview, or null while the text is not a valid amount. */
export function previewAmount(text: string): Paise | null {
  const result = parseAmount(text);
  return result.ok ? result.value : null;
}
