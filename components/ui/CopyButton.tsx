'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { copyText } from '@/lib/copy'

/* ─── CopyButton ─────────────────────────────────────────────────────────────
   Theme-matched icon control for copying a single field value to the clipboard.
   Pass `load` instead of `value` when the value is fetched on click (an audited
   secret read): the button stays enabled and copies whatever `load` returns.
──────────────────────────────────────────────────────────────────────────── */
export function CopyButton({
  value,
  load,
  label,
  className = '',
  successMessage = 'Copied',
  disabled: disabledProp = false,
}: {
  value?: string | null | undefined
  /** Fetches the value on click. Return null to cancel silently (the loader reported its own error). */
  load?: () => Promise<string | null>
  label: string
  className?: string
  /** Toast body after a successful copy (use for one-time full secrets). */
  successMessage?: string
  disabled?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const text = (value ?? '').trim()
  const disabled = disabledProp || loading || (!load && (!text || text === '—'))

  const handleClick = async () => {
    if (disabled) return
    let next = text
    if (load) {
      setLoading(true)
      try {
        const loaded = await load()
        if (loaded === null) return
        next = loaded
      } finally {
        setLoading(false)
      }
    }
    const ok = await copyText(next)
    if (!ok) {
      toast.error('Could not copy')
      return
    }
    toast.success(successMessage)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => void handleClick()}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      style={{
        borderColor: 'var(--qp-border)',
        color: copied ? 'var(--qp-primary)' : 'var(--qp-text-secondary)',
        backgroundColor: 'var(--qp-card)',
      }}
      aria-label={label}
    >
      {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={2} />}
    </button>
  )
}
