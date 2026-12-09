import type { InputHTMLAttributes, ReactNode } from 'react'

/* ─── Checkbox ───────────────────────────────────────────────────────────────
   Shared checkbox. Navy accent from --qp-primary; optional inline label.
──────────────────────────────────────────────────────────────────────────── */
export function Checkbox({
  label,
  className = '',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label?: ReactNode }) {
  const box = (
    <input
      {...props}
      type="checkbox"
      className={[
        'h-4 w-4 shrink-0 cursor-pointer rounded border-qp-border-dark disabled:cursor-not-allowed disabled:opacity-60',
        label ? '' : className,
      ].join(' ')}
    />
  )
  if (!label) return box
  return (
    <label className={`inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-qp-ink-2 ${className}`}>
      {box}
      <span>{label}</span>
    </label>
  )
}
