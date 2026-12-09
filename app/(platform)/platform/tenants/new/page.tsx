'use client'

import Link from 'next/link'
import { PlatformShell } from '@/components/layout/PlatformShell'

export default function PlatformNewTenantPage() {
  return (
    <PlatformShell title="Create tenant">
      <section className="qp-panel max-w-xl p-qp-card">
        <p className="mb-3 text-[13px] leading-relaxed text-qp-ink-2">
          Provisioning creates a database and Super Admin. That path is the CLI so a half-built Tenant cannot stay ACTIVE.
        </p>
        <pre className="mb-4 overflow-x-auto rounded-qp border border-qp-border bg-qp-muted p-3 text-[13px] text-qp-ink">pnpm provision:tenant your-slug</pre>
        <Link className="text-[13px] font-semibold text-qp-primary underline-offset-2 hover:underline" href="/platform/tenants">
          Back to tenants
        </Link>
      </section>
    </PlatformShell>
  )
}
