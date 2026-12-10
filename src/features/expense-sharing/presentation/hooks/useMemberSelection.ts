import { useState } from 'react';

import type { PersonSummary } from '../../domain/models/person';

/** Local member selection, seeded once from loaded data. Shared by Create and Manage members. */
export function useMemberSelection(initial: readonly number[]) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(() => new Set(initial));
  const [added, setAdded] = useState<PersonSummary[]>([]);

  const toggle = (id: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  const personAdded = (person: PersonSummary) => {
    setAdded((current) =>
      current.some((p) => p.id === person.id) ? current : [...current, person],
    );
    setSelected((current) => new Set(current).add(person.id));
  };

  return { selected, added, toggle, personAdded };
}
