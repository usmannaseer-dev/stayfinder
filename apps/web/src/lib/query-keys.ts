export const queryKeys = {
  authMe: ['auth', 'me'] as const,
  listings: (params?: Record<string, unknown>) => ['listings', 'list', params ?? {}] as const,
  listingDetail: (id: string) => ['listings', 'detail', id] as const,
  myListings: (status?: string) => ['listings', 'mine', status ?? 'all'] as const,
  listingReviews: (id: string, page = 1) => ['listings', 'reviews', id, page] as const,
  favorites: ['favorites'] as const,
  bookings: (asRole: 'guest' | 'host', status?: string) =>
    ['bookings', asRole, status ?? 'all'] as const,
  adminStats: ['admin', 'stats'] as const,
  adminListings: (params?: Record<string, unknown>) => ['admin', 'listings', params ?? {}] as const,
  adminUsers: (params?: Record<string, unknown>) => ['admin', 'users', params ?? {}] as const,
  adminBookings: (status?: string) => ['admin', 'bookings', status ?? 'all'] as const,
  adminAudit: (page = 1) => ['admin', 'audit', page] as const,
  aiUsage: (global = false) => ['ai', 'usage', global] as const,
};
