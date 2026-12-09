import type { InputHTMLAttributes } from 'react'

/* ─── Styled Input primitive ─────────────────────────────────────────────────
   Use inside <FormField> for automatic label + error display.
   Direct usage: <Input value={...} onChange={...} />
   Look comes from `.qp-control` in globals.css (height, border, focus ring).
──────────────────────────────────────────────────────────────────────────── */
export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={['qp-control', className].join(' ')} />
}
