'use client'

export function ChartCard({
  title,
  subtitle,
  actions,
  loading = false,
  error,
  empty,
  emptyMessage = 'No data in this range',
  className = '',
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  loading?: boolean
  error?: string | null
  empty?: boolean
  emptyMessage?: string
  className?: string
  children: React.ReactNode
}) {
  let body: React.ReactNode = children
  if (loading) {
    body = (
      <div className="flex h-full min-h-[160px] items-end gap-1.5 px-2 pb-2" role="status" aria-label="Loading chart">
        {[40, 65, 30, 80, 55, 70, 45, 60].map((height, index) => (
          <div key={index} className="flex-1 rounded-t qp-shimmer" style={{ height: `${height}%` }} />
        ))}
      </div>
    )
  } else if (error) {
    body = (
      <p className="flex min-h-[72px] items-center justify-center px-3 text-center text-xs" role="alert" style={{ color: 'var(--qp-danger)' }}>
        {error}
      </p>
    )
  } else if (empty) {
    body = (
      <p className="flex min-h-[72px] items-center justify-center px-3 text-center text-xs" style={{ color: 'var(--qp-text-muted)' }}>
        {emptyMessage}
      </p>
    )
  }

  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-[17px] border border-qp-border bg-qp-card ${className}`}
      aria-label={title}
    >
      <header
        className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 border-b border-[var(--qp-row-border)] px-5 py-3.5"
      >
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold tracking-[-0.01em] text-qp-primary">{title}</h2>
          {subtitle ? (
            <p className="mt-0.5 truncate text-xs text-qp-subtle">{subtitle}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </header>
      <div className="min-h-0 flex-1 px-5 py-4">{body}</div>
    </section>
  )
}

export function ChartLegend({ items }: { items: ReadonlyArray<{ label: string; color: string }> }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-qp-subtle">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1">
          <span className="inline-block h-[9px] w-[9px] rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export function SegmentedToggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: ReadonlyArray<{ id: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-[9px] border border-qp-border bg-qp-muted p-0.5"
    >
      {options.map((option) => {
        const active = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.id)}
            className="h-7 rounded-[7px] px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--qp-primary-ring)]"
            style={{
              backgroundColor: active ? 'var(--qp-card)' : 'transparent',
              color: active ? 'var(--qp-text-primary)' : 'var(--qp-text-muted)',
              boxShadow: active ? 'var(--qp-shadow-sm)' : 'none',
            }}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
