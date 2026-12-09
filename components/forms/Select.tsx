import type { SelectHTMLAttributes } from 'react'

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23788395' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`

/* ─── Styled Select primitive ────────────────────────────────────────────────
   Use inside <FormField> for automatic label + error display.
   Direct usage: <Select value={...} onChange={...}><option .../></Select>
──────────────────────────────────────────────────────────────────────────── */
export function Select({ children, className = '', style, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={['qp-control appearance-none bg-no-repeat pr-8', className].join(' ')}
      style={{
        backgroundImage: CHEVRON,
        backgroundPosition: 'right 10px center',
        backgroundSize: '12px',
        ...style,
      }}
    >
      {children}
    </select>
  )
}
