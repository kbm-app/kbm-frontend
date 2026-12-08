import { canAccessRoute } from '@/config/access'
import { User } from '@/types/user'

const HALAMAN_UTAMA = '/dashboard'
const BASE = 'http://internal.invalid'

/**
 * Nilai `?redirect=` bisa diisi siapa saja lewat link, jadi hanya path di aplikasi ini
 * yang diterima (mencegah open redirect ke `https://…`, `//…`, `/\…`, atau `javascript:`).
 */
export function pathInternal(redirect: string | null): string | null {
  if (!redirect?.startsWith('/')) return null

  try {
    const url = new URL(redirect, BASE)
    if (url.origin !== BASE || url.pathname.startsWith('//')) return null
    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}

/** Alamat halaman login yang mengingat halaman asal. */
export function urlLogin(asal: string): string {
  if (asal === '/' || asal === HALAMAN_UTAMA) return '/login'
  return `/login?redirect=${encodeURIComponent(asal)}`
}

/** Halaman yang dibuka sesudah login, dibaca dari query string halaman login. */
export function tujuanSetelahLogin(search: string, user: User): string {
  const path = pathInternal(new URLSearchParams(search).get('redirect'))
  if (!path) return HALAMAN_UTAMA

  const { pathname } = new URL(path, BASE)
  // Akun yang login bisa beda dari pemilik sesi sebelumnya (HP dipakai bergantian)
  if (pathname === '/login' || !canAccessRoute(user, pathname)) return HALAMAN_UTAMA

  return path
}
