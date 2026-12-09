/* ─── FormSection ─────────────────────────────────────────────────────────────
   Named section block inside a form card: compact accent title bar + content.
   Usage:
     <FormSection title="Basic Information">
       <FormGrid>...</FormGrid>
     </FormSection>
──────────────────────────────────────────────────────────────────────────── */
export function FormSection({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section>
      <div className="mb-3 flex items-start justify-between gap-2 border-b border-[var(--qp-row-border)] pb-2.5">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight text-qp-ink">{title}</p>
          {description ? <p className="mt-1 text-xs leading-snug text-qp-subtle">{description}</p> : null}
        </div>
        {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  )
}
