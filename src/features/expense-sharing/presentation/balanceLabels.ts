import type { TextTone } from '@/shared/components/AppText';

import type { PersonSummary } from '../domain/models/person';
import { formatRupees } from '../domain/money';

/** "You" for the self participant, otherwise the person's name. */
export function personLabel(person: Pick<PersonSummary, 'name' | 'isSelf'>): string {
  return person.isSelf ? 'You' : person.name;
}

/** "Gets back ₹500.00" / "Owes ₹200.00" / "Settled up". */
export function netLabel(net: number, isSelf: boolean): { text: string; tone: TextTone } {
  if (net > 0) {
    return {
      text: `${isSelf ? 'You get back' : 'Gets back'} ${formatRupees(net)}`,
      tone: 'success',
    };
  }
  if (net < 0) {
    return { text: `${isSelf ? 'You owe' : 'Owes'} ${formatRupees(-net)}`, tone: 'danger' };
  }
  return { text: 'Settled up', tone: 'muted' };
}
