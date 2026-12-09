'use client'

import Link from 'next/link'
import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { HeaderActionsSlotContext, useRegisterPageBack } from '@/lib/pageBack'
import { Button } from './Button'

/* ─── PageHeader ──────────────────────────────────────────────────────────────
   Toolbar above a page's content: back link, subtitle, meta, actions.
   The screen title lives only in the AppShell header; this never repeats it.
   Renders nothing when there is no back link, subtitle, meta or action.
   Usage:
     <PageHeader
       subtitle="12 users"
       action={<a href="/users/new">+ New User</a>}
     />
──────────────────────────────────────────────────────────────────────────── */
export function PageHeader({
  subtitle,
  backHref,
  backLabel,
  action,
  meta,
}: {
  subtitle?: string
  backHref?: string
  backLabel?: string
  action?: React.ReactNode
  /** Inline secondary info (counts, live indicators, as-of time). */
  meta?: React.ReactNode
}) {
  useRegisterPageBack(Boolean(backHref))
  const headerSlot = useContext(HeaderActionsSlotContext)
  /* Inside AppShell the action moves into the top bar (sm and up) so the page body
     does not spend a row on one button; phones keep it in the page. */
  const actionInHeader = Boolean(action && headerSlot)
  const portaled = actionInHeader && headerSlot ? createPortal(action, headerSlot) : null
  if (!backHref && !subtitle && !meta && !action) return null
  if (!backHref && !subtitle && !meta && actionInHeader) {
    return (
      <>
        {portaled}
        <div className="mb-qp-gap flex flex-wrap items-center justify-end gap-2 sm:hidden">{action}</div>
      </>
    )
  }
  return (
    <>
    {portaled}
    <div className="mb-qp-gap flex min-h-qp-ctl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
        {backHref ? (
          <Link
            href={backHref}
            className="flex items-center gap-1 text-[13px] font-medium text-qp-subtle transition-colors hover:text-qp-ink"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            {backLabel ?? 'Back'}
          </Link>
        ) : null}
        {subtitle ? (
          <p className="text-[13px] text-qp-subtle">{subtitle}</p>
        ) : null}
        {meta ? <div className="text-[13px] text-qp-subtle">{meta}</div> : null}
      </div>
      {action ? (
        <div className={`flex shrink-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end ${actionInHeader ? 'sm:hidden' : ''}`}>
          {action}
        </div>
      ) : null}
    </div>
    </>
  )
}

/* ─── PrimaryButton ───────────────────────────────────────────────────────────
   Standard primary action button — theme accent filled.
──────────────────────────────────────────────────────────────────────────── */
export function PrimaryButton({
  href,
  onClick,
  children,
  type = 'button',
  disabled = false,
  loading = false,
}: {
  href?: string
  onClick?: () => void
  children: React.ReactNode
  type?: 'button' | 'submit'
  disabled?: boolean
  loading?: boolean
}) {
  if (href) {
    return <Button href={href} variant="primary">{children}</Button>
  }
  return (
    <Button type={type} onClick={onClick} disabled={disabled} loading={loading} variant="primary">
      {children}
    </Button>
  )
}

/* ─── OutlineButton ───────────────────────────────────────────────────────────
   Standard secondary/cancel button — bordered.
──────────────────────────────────────────────────────────────────────────── */
export function OutlineButton({
  href,
  onClick,
  children,
  type = 'button',
  disabled = false,
}: {
  href?: string
  onClick?: () => void
  children: React.ReactNode
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  if (href) {
    return <Button href={href} variant="secondary">{children}</Button>
  }
  return (
    <Button type={type} onClick={onClick} disabled={disabled} variant="secondary">
      {children}
    </Button>
  )
}

/* ─── DangerButton ────────────────────────────────────────────────────────────
   Standard destructive action button — red filled.
──────────────────────────────────────────────────────────────────────────── */
export function DangerButton({
  onClick,
  children,
  type = 'button',
  disabled = false,
  loading = false,
}: {
  onClick?: () => void
  children: React.ReactNode
  type?: 'button' | 'submit'
  disabled?: boolean
  loading?: boolean
}) {
  return (
    <Button type={type} onClick={onClick} disabled={disabled} loading={loading} variant="danger">
      {children}
    </Button>
  )
}

/* ─── ErrorAlert / Alert ──────────────────────────────────────────────────────
   Styled alert for API errors and success messages.
──────────────────────────────────────────────────────────────────────────── */
export function ErrorAlert({ message, type = 'error' }: { message: string | null; type?: 'error' | 'success' }) {
  if (!message) return null
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className="flex items-center gap-2 rounded-qp border px-3.5 py-2.5 text-[13px] font-medium"
      style={{
        backgroundColor: type === 'error' ? 'var(--qp-danger-bg)' : 'var(--qp-success-bg)',
        borderColor: type === 'error' ? 'var(--qp-danger-border)' : 'var(--qp-success-border)',
        color: type === 'error' ? 'var(--qp-danger)' : 'var(--qp-success)',
      }}
    >
      <svg className="shrink-0" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        {type === 'error' ? (
          <>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </>
        ) : (
          <>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
          </>
        )}
      </svg>
      {message}
    </div>
  )
}

/* ─── LoadingSpinner ──────────────────────────────────────────────────────────
   Full-area loading state — replaces the plain "Loading" text.
──────────────────────────────────────────────────────────────────────────── */
export function LoadingSpinner() {
  return (
    <div className="flex items-center gap-2 py-6 text-qp-subtle">
      <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
      </svg>
      <span className="text-sm">Loading…</span>
    </div>
  )
}

/* ─── PageLoading ─────────────────────────────────────────────────────────────
   Whole-screen placeholder while the session / first fetch resolves.
──────────────────────────────────────────────────────────────────────────── */
export function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <LoadingSpinner />
    </div>
  )
}
