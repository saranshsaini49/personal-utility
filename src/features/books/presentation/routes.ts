/** Every Books URL in one place. Must match the route files under app/books/. */
export const bookRoutes = {
  library: '/books',
  add: '/books/new',
  details: (id: number) => `/books/${id}` as const,
  edit: (id: number) => `/books/${id}/edit` as const,
  progress: (id: number) => `/books/${id}/progress` as const,
} as const;
