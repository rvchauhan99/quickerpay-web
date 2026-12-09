'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import type { TransactionDetail } from '@quickerpay/shared-types'
import { AppShell } from '@/components/layout/AppShell'
import { DataTable, EmptyState, StatusBadge, TableSkeleton } from '@/components/ui/FilterBar'
import { apiRequest, ApiClientError } from '@/lib/api'
import { formatDateTimeIst } from '@/lib/datetime'
import { MoneyDisplay, RateDisplay } from '@/lib/money'
import { useTenantScreen } from '@/lib/useTenantScreen'
import { ErrorAlert, PageHeader, PageLoading } from '@/components/ui/PageHeader'

export default function TransactionDetailPage() {
  const params = useParams<{ id: string }>()
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('TRANSACTIONS')
  const [detail, setDetail] = useState<TransactionDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!accessToken || !allowed) return
    void apiRequest<TransactionDetail>(`/api/v1/transactions/${params.id}`, { token: accessToken })
      .then(setDetail)
      .catch((caught) => setError(caught instanceof ApiClientError ? `${caught.message}${caught.requestId ? ` (${caught.requestId})` : ''}` : 'Not found'))
  }, [accessToken, allowed, params.id])

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden

  return (
    <AppShell title={detail ? `Transaction ${detail.reference}` : 'Transaction'} role={user.role} menus={menus}>
      <PageHeader backHref="/transactions" backLabel="Transactions" />
      <ErrorAlert message={error} />
      {!detail && !error ? <TableSkeleton /> : null}
      {detail ? (
        <div className="space-y-5">
          <section className="qp-panel grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
            <Fact label="Type">{detail.type}</Fact>
            <Fact label="Status"><StatusBadge status={detail.status} /></Fact>
            <Fact label="Amount"><MoneyDisplay amountMinor={detail.amount_minor} /></Fact>
            <Fact label="UTR">{detail.utr ?? '—'}</Fact>
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-qp-ink">Events</h2>
            <DataTable
              columns={[
                { key: 'when', heading: 'TIME' },
                { key: 'event', heading: 'EVENT' },
                { key: 'from', heading: 'FROM' },
                { key: 'to', heading: 'TO' },
                { key: 'reason', heading: 'REASON' },
              ]}
              rows={detail.events.map((row) => ({
                when: formatDateTimeIst(row.created_at),
                event: row.event_type,
                from: row.from_status ?? '—',
                to: row.to_status,
                reason: row.reason ?? '—',
              }))}
              empty={<EmptyState message="No events" />}
            />
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-qp-ink">Ledger</h2>
            <DataTable
              columns={[
                { key: 'when', heading: 'DATE & TIME' },
                { key: 'credit', heading: 'CREDIT' },
                { key: 'debit', heading: 'DEBIT' },
                { key: 'balance', heading: 'BALANCE' },
                { key: 'remark', heading: 'REMARK' },
              ]}
              rows={detail.ledger.map((row) => ({
                when: formatDateTimeIst(row.created_at),
                credit: <MoneyDisplay amountMinor={row.credit_minor} />,
                debit: <MoneyDisplay amountMinor={row.debit_minor} />,
                balance: <MoneyDisplay amountMinor={row.balance_after_minor} />,
                remark: row.remark ?? '—',
              }))}
              empty={<EmptyState message="No ledger lines" />}
            />
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-qp-ink">Commission</h2>
            {detail.commission ? (
              <div className="qp-panel grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
                <Fact label="Rate kind">{detail.commission.rate_kind}</Fact>
                <Fact label="Merchant rate"><RateDisplay rateBp={detail.commission.merchant_rate_bp} /></Fact>
                <Fact label="Admin rate"><RateDisplay rateBp={detail.commission.banker_rate_bp} /></Fact>
                <Fact label="Amount"><MoneyDisplay amountMinor={detail.commission.banker_commission_minor} /></Fact>
              </div>
            ) : (
              <EmptyState message="No snapshot" />
            )}
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-qp-ink">Audit</h2>
            <DataTable
              columns={[
                { key: 'when', heading: 'TIME' },
                { key: 'action', heading: 'ACTION' },
                { key: 'actor', heading: 'ACTOR' },
              ]}
              rows={detail.audit.map((row) => ({
                when: formatDateTimeIst(row.created_at),
                action: row.action,
                actor: row.actor_id ?? '—',
              }))}
              empty={<EmptyState message="No audit rows" />}
            />
          </section>
        </div>
      ) : null}
    </AppShell>
  )
}

/** One label/value pair in a detail summary panel. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-qp-subtle">{label}</p>
      <div className="mt-1 truncate text-sm font-semibold text-qp-ink">{children}</div>
    </div>
  )
}
