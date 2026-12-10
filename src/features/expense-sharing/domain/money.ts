// Generic paise helpers live in @/shared/money so every feature formats money the same way.
export {
  formatRupees,
  MAX_AMOUNT_PAISE,
  paiseToInput,
  parseRupees,
  sumPaise,
  type Paise,
} from '@/shared/money';

/** Percentages are stored as integer basis points: 12.5% = 1250. 100% = 10000. */
export const FULL_PERCENT_BP = 10_000;
const PERCENT_TEXT = /^(\d{1,3})(?:\.(\d{0,2}))?$/;

/** "12.5" -> 1250 basis points. Null for invalid input or more than 100%. */
export function parsePercent(text: string): number | null {
  const match = PERCENT_TEXT.exec(text.trim().replace(/%$/, ''));
  if (!match) {
    return null;
  }
  const value = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return value <= FULL_PERCENT_BP ? value : null;
}

/** 1250 -> "12.5%", 3333 -> "33.33%". */
export function formatPercent(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100);
  const fraction = basisPoints % 100;
  if (fraction === 0) {
    return `${whole}%`;
  }
  return `${whole}.${String(fraction).padStart(2, '0').replace(/0$/, '')}%`;
}

export function percentToInput(basisPoints: number): string {
  return formatPercent(basisPoints).replace('%', '');
}
