'use client'

import { ScanSearch } from 'lucide-react'

/**
 * Prominent animated status while hosted-pay OCR reads a screenshot.
 * CSS-only — no extra deps.
 */
export function OcrScanningLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex w-full flex-col items-center gap-3 rounded-xl border border-qp-border bg-qp-info-bg px-4 py-4 shadow-sm"
    >
      <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-qp-border bg-qp-card shadow-inner">
        <ScanSearch className="h-8 w-8 text-qp-info" strokeWidth={2} aria-hidden />
        <span
          className="pointer-events-none absolute inset-x-1 h-0.5 rounded-full bg-qp-info opacity-80 animate-ocr-scan"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute inset-0 bg-qp-info-bg opacity-40 animate-pulse"
          aria-hidden
        />
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-semibold tracking-tight text-qp-ink">Fetching UTR from image</p>
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-qp-info">
          <span>Please wait</span>
          <span className="inline-flex gap-0.5" aria-hidden>
            <span className="h-1 w-1 animate-ocr-dot rounded-full bg-qp-info [animation-delay:0ms]" />
            <span className="h-1 w-1 animate-ocr-dot rounded-full bg-qp-info [animation-delay:160ms]" />
            <span className="h-1 w-1 animate-ocr-dot rounded-full bg-qp-info [animation-delay:320ms]" />
          </span>
        </p>
      </div>
    </div>
  )
}
