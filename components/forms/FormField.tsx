/* ─── FormField ───────────────────────────────────────────────────────────────
   Wraps any input with a label and optional error message.
   Usage:
     <FormField label="Username" required error="Required">
       <Input value={...} onChange={...} />
     </FormField>
──────────────────────────────────────────────────────────────────────────── */
const WIDTH_CLASS = {
  xs: 'w-full sm:w-[120px]',
  sm: 'w-full sm:w-[150px]',
  md: 'w-full sm:w-[190px]',
  lg: 'w-full sm:w-[250px]',
} as const

export function FormField({
  label,
  required,
  error,
  hint,
  width,
  htmlFor,
  wrap = false,
  children,
}: {
  label: string
  required?: boolean
  error?: string | null | undefined
  hint?: string
  /** Fixed width inside flex rows (FilterBar). Grid layouts ignore it on mobile. */
  width?: keyof typeof WIDTH_CLASS
  htmlFor?: string
  /** Show the full label on a second line. Default keeps a single truncated line. */
  wrap?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-qp-label ${width ? WIDTH_CLASS[width] : ''}`}>
      <label
        htmlFor={htmlFor}
        className={`${wrap ? 'whitespace-normal' : 'truncate'} text-qp-label font-medium leading-tight text-qp-label-ink`}
      >
        {label}
        {required ? <span className="ml-0.5 text-qp-danger">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium leading-tight text-qp-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs leading-tight text-qp-subtle">{hint}</p>
      ) : null}
    </div>
  )
}
