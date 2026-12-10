/** Collapses whitespace so "  Rahul   K " is stored and shown as "Rahul K". */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/**
 * Key used to detect duplicate names: whitespace-collapsed, Unicode-normalized and
 * case-folded, so "rahul k" and "Rahul  K" are the same name.
 */
export function nameKey(name: string): string {
  return normalizeName(name).normalize('NFC').toLowerCase();
}
