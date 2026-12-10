'use client'

import { useCallback, useEffect, useState } from 'react'
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs'
import type { GatewaySecretReveal, MerchantDetail, MerchantListItem, Pagination } from '@quickerpay/shared-types'
import { MERCHANT_STATUSES } from '@quickerpay/shared-types'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader, PrimaryButton, PageLoading } from '@/components/ui/PageHeader'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CopyButton } from '@/components/ui/CopyButton'
import { Modal } from '@/components/ui/Modal'
import { PayoutAuthenticatorReveal } from '@/components/forms/PayoutAuthenticatorReveal'
import { ResetTemporaryPasswordDialog } from '@/components/forms/ResetTemporaryPasswordDialog'
import { DataTable, EmptyState, FilterBar, StatusBadge, TableSkeleton } from '@/components/ui/FilterBar'
import { IconButton } from '@/components/ui/IconButton'
import { Pencil, List, Ban, CircleCheck, KeyRound, ShieldCheck } from 'lucide-react'
import { Input } from '@/components/forms/Input'
import { Select } from '@/components/forms/Select'
import { FormField } from '@/components/forms/FormField'
import { apiListRequest, apiRequest, ApiClientError } from '@/lib/api'
import { formatDateTimeIst } from '@/lib/datetime'
import { merchantLabel } from '@/lib/labels'
import { RateDisplay } from '@/lib/money'
import { hasMenu } from '@/lib/session'
import { useTenantScreen } from '@/lib/useTenantScreen'

function openBp(rates: MerchantDetail['rates'], kind: 'PAYIN' | 'PAYOUT'): number | undefined {
  return rates.find((row) => row.rate_kind === kind)?.rate_bp
}

export default function MerchantsPage() {
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('MERCHANTS')
  const [filters, setFilters] = useQueryStates({
    status: parseAsString.withDefault(''),
    q: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
    page_size: parseAsInteger.withDefault(10),
  })
  const [rows, setRows] = useState<MerchantDetail[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [suspend, setSuspend] = useState<MerchantDetail | null>(null)
  const [activate, setActivate] = useState<MerchantDetail | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [passwordTarget, setPasswordTarget] = useState<MerchantDetail | null>(null)
  const [passwordDone, setPasswordDone] = useState<{ merchant: MerchantDetail; password: string } | null>(null)
  const [twoFaTarget, setTwoFaTarget] = useState<MerchantDetail | null>(null)
  const [twoFaDone, setTwoFaDone] = useState<{ merchant: MerchantDetail; reveal: GatewaySecretReveal } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    query.set('page', String(filters.page))
    query.set('page_size', String(filters.page_size))
    if (filters.status) query.set('status', filters.status)
    if (filters.q) query.set('q', filters.q)
    try {
      const result = await apiListRequest<MerchantListItem>(`/api/v1/merchants?${query}`)
      const details = await Promise.all(
        result.items.map((row) => apiRequest<MerchantDetail>(`/api/v1/merchants/${row.id}`)),
      )
      setRows(details)
      setPagination(result.pagination)
    } catch (caught) {
      setError(caught instanceof ApiClientError ? `${caught.message}${caught.requestId ? ` (${caught.requestId})` : ''}` : 'Could not load')
    } finally {
      setLoading(false)
    }
  }, [filters.page, filters.page_size, filters.status, filters.q])

  useEffect(() => {
    if (ready && allowed) void load()
  }, [ready, allowed, load])

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden

  const handleSuspend = async () => {
    if (!accessToken || !suspend || submitting) return
    setSubmitting(true)
    try {
      await apiRequest(`/api/v1/merchants/${suspend.id}/status`, {
        method: 'POST',
        token: accessToken,
        body: { status: 'SUSPENDED' },
      })
      setSuspend(null)
      toast.success(`${merchantLabel()} suspended. Synced banks disabled; reconnect panel after Activate.`)
      await load()
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not suspend')
    } finally {
      setSubmitting(false)
    }
  }

  /** Replaces the Exchange Master's pay-out authenticator; the old code stops working at once. */
  const handleResetTwoFa = async () => {
    if (!accessToken || !twoFaTarget || submitting) return
    setSubmitting(true)
    try {
      const reveal = await apiRequest<GatewaySecretReveal>(
        `/api/v1/merchants/${twoFaTarget.id}/gateway/authenticator/regenerate`,
        { method: 'POST', token: accessToken },
      )
      setTwoFaDone({ merchant: twoFaTarget, reveal })
      setTwoFaTarget(null)
      toast.success('Authenticator reset. Share the new QR with the exchange.')
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not reset the authenticator')
    } finally {
      setSubmitting(false)
    }
  }

  const handleActivate = async () => {
    if (!accessToken || !activate || submitting) return
    setSubmitting(true)
    try {
      await apiRequest(`/api/v1/merchants/${activate.id}/status`, {
        method: 'POST',
        token: accessToken,
        body: { status: 'ACTIVE' },
      })
      setActivate(null)
      toast.success(`${merchantLabel()} activated. Reconnect panel credentials; re-enable banks from Bank Details.`)
      await load()
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not activate')
    } finally {
      setSubmitting(false)
    }
  }

  const canEdit = hasMenu(menus, 'MERCHANTS', 'can_edit')
  const isSuperAdmin = user.role === 'SUPER_ADMIN'

  return (
    <AppShell title={merchantLabel({ plural: true })} role={user.role} menus={menus}>
      <PageHeader
        action={
          hasMenu(menus, 'MERCHANTS', 'can_create') ? (
            <PrimaryButton href="/merchants/new">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              New {merchantLabel()}
            </PrimaryButton>
          ) : null
        }
      />
      <FilterBar
        onApply={() => void load()}
        onClear={() => void setFilters({ status: '', q: '', page: 1 })}
        onReload={() => void load()}
      >
        <FormField label="Status">
          <Select value={filters.status} onChange={(event) => void setFilters({ status: event.target.value, page: 1 })} aria-label="Status">
            <option value="">All statuses</option>
            {MERCHANT_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Search">
          <Input placeholder="code or name" value={filters.q} onChange={(event) => void setFilters({ q: event.target.value })} aria-label="Search" />
        </FormField>
      </FilterBar>
      {loading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          columns={[
            { key: 'code', heading: 'CODE' },
            { key: 'name', heading: 'LEGAL NAME' },
            { key: 'payin', heading: 'PAYIN RATE' },
            { key: 'payout', heading: 'PAYOUT RATE' },
            { key: 'status', heading: 'STATUS' },
            { key: 'created', heading: 'CREATED' },
            { key: 'actions', heading: 'ACTION' },
          ]}
          rows={rows.map((row) => ({
            code: row.merchant_code,
            name: row.legal_name,
            payin: <RateDisplay rateBp={openBp(row.rates, 'PAYIN')} />,
            payout: <RateDisplay rateBp={openBp(row.rates, 'PAYOUT')} />,
            status: <StatusBadge status={row.status} />,
            created: formatDateTimeIst(row.created_at),
            actions: (
              <span className="flex items-center gap-1">
                <IconButton href={`/merchants/${row.id}`} icon={<Pencil size={15} strokeWidth={1.75} />} tooltip="Edit" />
                <IconButton href={`/transactions?merchant_id=${row.id}`} icon={<List size={15} strokeWidth={1.75} />} tooltip="View transactions" />
                {canEdit && row.portal_user_id && row.portal_user_status === 'ACTIVE' ? (
                  <IconButton
                    icon={<KeyRound size={15} strokeWidth={1.75} />}
                    tooltip="Reset password"
                    onClick={() => setPasswordTarget(row)}
                  />
                ) : null}
                {canEdit && isSuperAdmin && row.integration_type === 'API' ? (
                  <IconButton
                    icon={<ShieldCheck size={15} strokeWidth={1.75} />}
                    tooltip="Reset 2FA"
                    onClick={() => setTwoFaTarget(row)}
                  />
                ) : null}
                {hasMenu(menus, 'MERCHANTS', 'can_edit') && row.status === 'ACTIVE' ? (
                  <IconButton variant="danger" icon={<Ban size={15} strokeWidth={1.75} />} tooltip="Suspend" onClick={() => setSuspend(row)} />
                ) : null}
                {hasMenu(menus, 'MERCHANTS', 'can_edit') && row.status === 'SUSPENDED' ? (
                  <IconButton variant="primary" icon={<CircleCheck size={15} strokeWidth={1.75} />} tooltip="Activate" onClick={() => setActivate(row)} />
                ) : null}
              </span>
            ),
          }))}
          empty={<EmptyState message={`No ${merchantLabel({ plural: true })} found`} />}
          pagination={pagination ?? undefined}
          onPage={(page) => void setFilters({ page })}
          onPageSize={(size) => void setFilters({ page_size: size, page: 1 })}
        />
      )}
      {suspend ? (
        <ConfirmDialog
          title={`Suspend ${suspend.legal_name}?`}
          subtitle={`All banks synced with this ${merchantLabel()} will be disabled (panel + CRM). Panel credentials are cleared. Polls stop until you Activate and reconnect.`}
          confirmLabel="Suspend"
          loading={submitting}
          onCancel={() => setSuspend(null)}
          onConfirm={() => void handleSuspend()}
        />
      ) : null}
      {passwordTarget?.portal_user_id && accessToken ? (
        <ResetTemporaryPasswordDialog
          userId={passwordTarget.portal_user_id}
          accessToken={accessToken}
          title={`Reset password for ${passwordTarget.portal_username ?? passwordTarget.merchant_code}`}
          subtitle={`Sets a temporary portal password for ${passwordTarget.legal_name} and forces a change on next login. All sessions are revoked.`}
          confirmLabel="Reset password"
          onClose={() => setPasswordTarget(null)}
          onDone={(temporaryPassword) => {
            setPasswordDone({ merchant: passwordTarget, password: temporaryPassword })
            toast.success('Password reset. Sessions revoked.')
          }}
        />
      ) : null}
      {passwordDone ? (
        <Modal
          title="Portal login details"
          footer={
            <div className="flex justify-end">
              <PrimaryButton onClick={() => setPasswordDone(null)}>Done</PrimaryButton>
            </div>
          }
        >
          <p className="mb-3 text-xs" style={{ color: 'var(--qp-text-muted)' }}>
            Share these with {passwordDone.merchant.legal_name}. The temporary password must be changed at the next
            portal login and is not shown again.
          </p>
          <FormField label="Username">
            <div className="flex items-center gap-1">
              <Input
                value={passwordDone.merchant.portal_username ?? passwordDone.merchant.merchant_code}
                readOnly
                className="font-mono"
                aria-label="Portal username"
              />
              <CopyButton
                value={passwordDone.merchant.portal_username ?? passwordDone.merchant.merchant_code}
                label="Copy portal username"
                successMessage="Copied username"
              />
            </div>
          </FormField>
          <div className="mt-3">
            <FormField label="Temporary password">
              <div className="flex items-center gap-1">
                <Input value={passwordDone.password} readOnly className="font-mono" aria-label="Temporary password" />
                <CopyButton
                  value={passwordDone.password}
                  label="Copy temporary password"
                  successMessage="Copied temporary password"
                />
              </div>
            </FormField>
          </div>
        </Modal>
      ) : null}
      {twoFaTarget ? (
        <ConfirmDialog
          title={`Reset 2FA for ${twoFaTarget.legal_name}?`}
          subtitle="Issues a new pay-out authenticator. The old code stops working at once, so open pay-out links need the new code."
          confirmLabel="Reset 2FA"
          variant="primary"
          loading={submitting}
          onCancel={() => setTwoFaTarget(null)}
          onConfirm={() => void handleResetTwoFa()}
        />
      ) : null}
      {twoFaDone ? (
        <Modal
          title={`New authenticator · ${twoFaDone.merchant.merchant_code}`}
          size="lg"
          footer={
            <div className="flex justify-end">
              <PrimaryButton onClick={() => setTwoFaDone(null)}>Done</PrimaryButton>
            </div>
          }
        >
          <p className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>
            {twoFaDone.merchant.legal_name}. You can open this QR again from the {merchantLabel()} page, Advanced
            Settings, Authenticator.
          </p>
          <PayoutAuthenticatorReveal reveal={twoFaDone.reveal} />
        </Modal>
      ) : null}
      {activate ? (
        <ConfirmDialog
          title={`Activate ${activate.legal_name}?`}
          subtitle={`Sets the ${merchantLabel()} ACTIVE only. Reconnect panel credentials on the ${merchantLabel()} page, then re-enable banks from Bank Details. Banks are not restored automatically.`}
          confirmLabel="Activate"
          variant="primary"
          loading={submitting}
          onCancel={() => setActivate(null)}
          onConfirm={() => void handleActivate()}
        />
      ) : null}
    </AppShell>
  )
}
