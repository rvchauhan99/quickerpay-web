import type { ReactNode } from 'react'
import { BrandLockup } from '@/components/brand/BrandLockup'
import { brandName } from '@/lib/brand'

/* ─── AuthShell ───────────────────────────────────────────────────────────────
   Centered sign-in layout: brand above a white 420px card, footer below.
   Shared by tenant and platform sign-in so both look identical.
──────────────────────────────────────────────────────────────────────────── */
export function AuthShell({
  title,
  subtitle,
  brandSubtitle,
  children,
}: {
  title: string
  subtitle: string
  brandSubtitle?: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[var(--qp-auth-bg)] px-5 py-7 sm:px-7">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex justify-center sm:mb-10">
          <BrandLockup size="lg" tagline {...(brandSubtitle ? { subtitle: brandSubtitle } : {})} />
        </div>
        <section
          className="rounded-[15px] border border-[var(--qp-auth-card-border)] bg-qp-card px-6 pb-8 pt-8 sm:px-9 sm:pb-9 sm:pt-10"
          style={{ boxShadow: 'var(--qp-shadow-lg)' }}
        >
          <h1 className="mb-2 text-[25px] font-bold tracking-[-0.03em] text-[var(--qp-ink-strong)] sm:text-[27px]">{title}</h1>
          <p className="mb-7 text-sm leading-relaxed text-qp-subtle">{subtitle}</p>
          {children}
        </section>
        <p className="mt-6 text-center text-[11px] text-qp-subtle">
          © {new Date().getFullYear()} {brandName()}
        </p>
      </div>
    </main>
  )
}

/** Full-width ink submit button used on sign-in forms. */
export function AuthSubmit({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-[8px] border border-[var(--qp-ink-strong)] bg-[var(--qp-ink-strong)] text-sm font-semibold text-white transition-colors hover:bg-[var(--qp-ink-strong-hover)] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {loading ? (
        <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
      ) : null}
      {children}
    </button>
  )
}

/** Inline error box for sign-in forms. */
export function AuthError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-[8px] border border-[var(--qp-danger-border)] bg-qp-danger-bg px-3 py-2.5 text-xs font-medium leading-relaxed text-qp-danger">
      {message}
    </div>
  )
}
