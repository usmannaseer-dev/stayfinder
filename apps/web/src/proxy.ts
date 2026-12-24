/**
 * Next.js 16 proxy (lightweight UX guard for protected dashboard/admin paths).
 * Redirects visitors immediately if neither `sf_access` nor `sf_refresh` cookie is present.
 * True JWT verification, `isBlocked` checks, and RBAC are always enforced by the Express API.
 */
import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/dashboard', '/admin'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasAccess = request.cookies.has('sf_access');
  const hasRefresh = request.cookies.has('sf_refresh');
  const hasSessionHint = request.cookies.has('sf_session');

  if (!hasAccess && !hasRefresh && !hasSessionHint) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*'],
};
