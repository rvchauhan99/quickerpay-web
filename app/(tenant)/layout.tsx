'use client'

import { useEffect, type ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { BrandMark } from '@/components/brand/BrandMark'
import { SessionProvider, useSession } from '@/lib/session'
import { LiveStreamProvider } from '@/lib/live/LiveStreamProvider'
import { useOperationalStateSync } from '@/lib/live/useOperationalStateSync'

export default function TenantGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <NuqsAdapter>
      <SessionProvider>
        <LiveStreamProvider>
          <SessionGate>{children}</SessionGate>
        </LiveStreamProvider>
      </SessionProvider>
    </NuqsAdapter>
  )
}

function SessionGate({ children }: { children: ReactNode }) {
  const { ready, user } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const isLoginPage = pathname === '/login'

  useEffect(() => {
    if (ready && !user && !isLoginPage) {
      router.replace('/login')
    }
  }, [ready, user, isLoginPage, router])

  // Always render the login page — it manages its own loading state
  if (isLoginPage) return <>{children}</>

  if (!ready) return <FullScreenSpinner />

  // user is null and not on login — redirect is in-flight, render nothing
  if (!user) return null

  return (
    <>
      <OperationalStateSync />
      {children}
    </>
  )
}

function OperationalStateSync() {
  useOperationalStateSync()
  return null
}

function FullScreenSpinner() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-qp-surface">
      <div className="flex flex-col items-center gap-3">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div
            className="absolute inset-0 animate-spin rounded-full border-[3px]"
            style={{ borderColor: 'var(--qp-border)', borderTopColor: 'var(--qp-primary)' }}
          />
          <BrandMark size={22} />
        </div>
        <p className="text-sm text-qp-subtle">Loading…</p>
      </div>
    </div>
  )
}
