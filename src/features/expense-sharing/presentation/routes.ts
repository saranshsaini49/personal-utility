/** Every Expense Sharing URL in one place. Must match the route files under app/sharing/. */
export const sharingRoutes = {
  home: '/sharing',
  groups: '/sharing/groups',
  newGroup: '/sharing/groups/new',
  group: (id: number) => `/sharing/groups/${id}` as const,
  editGroup: (id: number) => `/sharing/groups/${id}/edit` as const,
  members: (id: number) => `/sharing/groups/${id}/members` as const,
  balances: (id: number) => `/sharing/groups/${id}/balances` as const,
  newSettlement: (groupId: number, prefill?: { from: number; to: number; amountPaise: number }) =>
    prefill
      ? (`/sharing/groups/${groupId}/settlements/new?from=${prefill.from}&to=${prefill.to}&amount=${prefill.amountPaise}` as const)
      : (`/sharing/groups/${groupId}/settlements/new` as const),
  settlement: (id: number) => `/sharing/settlements/${id}` as const,
  editSettlement: (id: number) => `/sharing/settlements/${id}/edit` as const,
  newExpense: (groupId: number) => `/sharing/groups/${groupId}/expenses/new` as const,
  expense: (id: number) => `/sharing/expenses/${id}` as const,
  editExpense: (id: number) => `/sharing/expenses/${id}/edit` as const,
  people: '/sharing/people',
  newPerson: '/sharing/people/new',
  editPerson: (id: number) => `/sharing/people/${id}` as const,
} as const;
