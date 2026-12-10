/**
 * Money is always an integer number of paise. Rupees exist only as user-typed text and
 * formatted output; no floating-point value is ever the source of truth. INR only.
 */
export type Paise = number;

/**
 * ₹1 crore, the largest single amount. Keeps every intermediate product (amount × weight,
 * amount × 10000 for percentages) and any realistic sum far below 2^53.
 */
export const MAX_AMOUNT_PAISE: Paise = 1_000_000_000;

const RUPEES_TEXT = /^(\d+)(?:\.(\d{0,2}))?$/;

/**
 * Parses rupee text such as "1250", "1,250.5" or "0.05" into paise using string arithmetic.
 * Returns null for anything else: negatives, more than two decimals, letters, empty text.
 */
export function parseRupees(text: string): Paise | null {
  const cleaned = text.trim().replace(/[,\s]/g, '').replace(/^₹/, '');
  const match = RUPEES_TEXT.exec(cleaned);
  if (!match) {
    return null;
  }
  const rupees = match[1]!.replace(/^0+(?=\d)/, '');
  const fraction = (match[2] ?? '').padEnd(2, '0');
  if (rupees.length > 8) {
    return null;
  }
  return Number(rupees) * 100 + Number(fraction);
}

/** Indian digit grouping: 1234567 -> "12,34,567". */
function groupIndian(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** "₹1,234.50". Always two decimals so amounts line up and never look rounded. */
export function formatRupees(paise: Paise): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, '0');
  return `${sign}₹${groupIndian(String(rupees))}.${fraction}`;
}

/** Plain editable text for a form field: 125050 -> "1250.50", 120000 -> "1200". */
export function paiseToInput(paise: Paise): string {
  const rupees = Math.floor(paise / 100);
  const fraction = paise % 100;
  return fraction === 0 ? String(rupees) : `${rupees}.${String(fraction).padStart(2, '0')}`;
}

export function sumPaise(values: readonly Paise[]): Paise {
  return values.reduce((total, value) => total + value, 0);
}
