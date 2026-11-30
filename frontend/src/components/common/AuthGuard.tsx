'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

const PUBLIC_PATHS = ['/auth/login', '/auth/register', '/']

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window === 'undefined') return
    const token = localStorage.getItem('brewlite_token')
    const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith('/auth/'))
    if (!token && !isPublic) {
      router.replace('/auth/login')
    }
  }, [pathname, router])

  return <>{children}</>
}