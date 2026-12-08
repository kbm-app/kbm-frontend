'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import LoginForm from '@/components/auth/LoginForm'
import { useMe } from '@/hooks/useAuth'
import { tujuanSetelahLogin } from '@/lib/redirect'

export default function LoginPage() {
  const router = useRouter()
  // Tanpa retry: 401 di halaman login itu wajar, dan retry yang berjalan bersamaan dengan
  // login bisa menimpa cookie sesi baru
  const { data: user } = useMe({ retry: false })

  useEffect(() => {
    if (user) router.replace(tujuanSetelahLogin(window.location.search, user))
  }, [user, router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm bg-card border border-border rounded-xl shadow-sm p-8">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-2xl font-bold text-foreground">KBM</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kegiatan Belajar Mengajar Kelompok Sidomulyo 1
          </p>
        </div>
        <LoginForm />
      </div>
    </div>
  )
}
