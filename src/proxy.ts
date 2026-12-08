import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { urlLogin } from '@/lib/redirect'

// /set-password dibuka dari link email (atur/reset password) oleh user yang belum login
const PUBLIC_ROUTES = ['/login', '/set-password']

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname === '/') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const isPublic = PUBLIC_ROUTES.includes(pathname)
  // Must match Laravel's session cookie name: Str::slug(APP_NAME).'-session'
  // (config/session.php) — with APP_NAME=KBM that's 'kbm-session', not the
  // Laravel default 'laravel-session'.
  const hasSession = request.cookies.has('kbm-session')

  if (!hasSession && !isPublic) {
    return NextResponse.redirect(new URL(urlLogin(pathname + request.nextUrl.search), request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
