/** Every Habit Tracker URL. Must match the route files under app/habits/. */
export const habitRoutes = {
  today: '/habits',
  all: '/habits/all',
  new: '/habits/new',
  details: (id: number) => `/habits/${id}` as const,
  edit: (id: number) => `/habits/${id}/edit` as const,
} as const;
