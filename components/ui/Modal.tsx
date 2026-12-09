'use client'

import { useEffect, type ReactNode } from 'react'

const SIZE_MAX_WIDTH: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

/* ─── Modal ───────────────────────────────────────────────────────────────────
   Viewport-capped dialog shell: sticky title + footer, scrollable body.
   Overlay also scrolls as a fallback when the panel is taller than the viewport
   (flex min-height:auto otherwise clips without a scroll region).
──────────────────────────────────────────────────────────────────────────── */
export function Modal({
  title,
  ariaLabel,
  children,
  footer,
  size = 'md',
}: {
  title: string
  ariaLabel?: string
  children: ReactNode
  footer: ReactNode
  /** Panel max width. Default md keeps existing dialogs unchanged. */
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain p-3 sm:p-4"
      style={{ backgroundColor: 'var(--qp-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
    >
      <div className="flex min-h-[calc(100dvh-1.5rem)] items-center justify-center sm:min-h-[calc(100dvh-2rem)]">
        <div
          className={`flex w-full ${SIZE_MAX_WIDTH[size]} max-h-[calc(100dvh-1.5rem)] min-h-0 flex-col overflow-hidden rounded-[15px] border border-qp-border bg-qp-card sm:max-h-[calc(100dvh-2rem)]`}
          style={{ boxShadow: 'var(--qp-shadow-lg)' }}
        >
          <div className="shrink-0 border-b border-[var(--qp-row-border)] px-5 py-4">
            <h3 className="text-base font-semibold text-qp-ink">{title}</h3>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            tabIndex={0}
            aria-label={`${ariaLabel ?? title} content`}
          >
            {children}
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--qp-row-border)] bg-[var(--qp-th-bg)] px-5 py-3.5">
            {footer}
          </div>
        </div>
      </div>
    </div>
  )
}
