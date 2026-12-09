'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { BrandLockup } from '@/components/brand/BrandLockup'

const LINKS = [
  { href: '/platform/tenants', label: 'Tenants' },
  { href: '/platform/health', label: 'Database health' },
]

/* ─── PlatformShell ───────────────────────────────────────────────────────────
   Platform Owner chrome: same white top bar as the tenant console, no sidebar.
──────────────────────────────────────────────────────────────────────────── */
export function PlatformShell({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname()
  return (
    <div className="min-h-screen bg-qp-surface">
      <header className="sticky top-0 z-10 flex h-qp-header items-center gap-6 border-b border-qp-border bg-qp-card px-qp-page-x">
        <BrandLockup size="md" subtitle="Platform" />
        <div className="h-8 w-px bg-qp-border" aria-hidden="true" />
        <h1 className="truncate text-[length:var(--qp-title-size)] font-bold tracking-[-0.02em] text-qp-ink">{title}</h1>
        <nav className="ml-auto flex items-center gap-1" aria-label="Platform">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-[11px] px-3 py-2 text-[13px] font-semibold transition-colors ${
                  active ? 'bg-[var(--qp-sidebar-active)] text-[var(--qp-sidebar-active-text)]' : 'text-[var(--qp-sidebar-text)] hover:bg-[var(--qp-sidebar-hover)]'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1800px] px-qp-page-x py-qp-page">{children}</main>
    </div>
  )
}
