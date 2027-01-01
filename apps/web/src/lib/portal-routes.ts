export function getPortalAreaKey(pathname: string): string {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'portal-admin';
  if (pathname === '/owner' || pathname.startsWith('/owner/')) return 'portal-owner';
  if (
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/bookings' ||
    pathname.startsWith('/bookings/') ||
    pathname === '/wallet' ||
    pathname === '/rewards' ||
    pathname === '/wishlist' ||
    pathname === '/gift-cards'
  ) {
    return 'portal-account';
  }
  return pathname;
}

export function isPortalAppRoute(pathname: string): boolean {
  const key = getPortalAreaKey(pathname);
  return key === 'portal-admin' || key === 'portal-owner' || key === 'portal-account';
}
