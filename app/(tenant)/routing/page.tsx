'use client'

import { useCallback, useEffect, useState } from 'react'
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs'
import type {
  BankBankerMode,
  MerchantRoutingItem,
  PayoutBankerMode,
  RoutingBankerRef,
} from '@quickerpay/shared-types'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader, PrimaryButton, ErrorAlert, PageLoading } from '@/components/ui/PageHeader'
import { DataTable, EmptyState, FilterBar, StatusBadge, TableSkeleton } from '@/components/ui/FilterBar'
import { Drawer } from '@/components/ui/Drawer'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { BankAdminsFormSection } from '@/components/forms/BankAdminsFormSection'
import { PayoutBankersFormSection } from '@/components/forms/PayoutBankersFormSection'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { Select } from '@/components/forms/Select'
import { apiListRequest, apiRequest, ApiClientError } from '@/lib/api'
import { bankerLabel, merchantLabel } from '@/lib/labels'
import { hasMenu } from '@/lib/session'
import { useTenantScreen } from '@/lib/useTenantScreen'

/**
 * Routing (menu ROUTING): change an Exchange Master's Deposit Managed By and
 * Withdrawal routing without full Exchange Master access. docs/03 section 4.6a.
 */
export default function RoutingPage() {
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('ROUTING')
  const [filters, setFilters] = useQueryStates({
    q: parseAsString.withDefault(''),
    banker_user_id: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
    page_size: parseAsInteger.withDefault(25),
  })
  const [rows, setRows] = useState<MerchantRoutingItem[]>([])
  const [total, setTotal] = useState(0)
  const [bankers, setBankers] = useState<RoutingBankerRef[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<MerchantRoutingItem | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    query.set('page', String(filters.page))
    query.set('page_size', String(filters.page_size))
    if (filters.q) query.set('q', filters.q)
    if (filters.banker_user_id) query.set('banker_user_id', filters.banker_user_id)
    if (filters.status) query.set('status', filters.status)
    try {
      const result = await apiListRequest<MerchantRoutingItem>(`/api/v1/routing/merchants?${query}`)
      setRows(result.items)
      setTotal(result.pagination.total)
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Could not load routing')
    } finally {
      setLoading(false)
    }
  }, [filters.page, filters.page_size, filters.q, filters.banker_user_id, filters.status])

  useEffect(() => {
    if (ready && allowed) void load()
  }, [ready, allowed, load])

  useEffect(() => {
    if (!ready || !allowed || !accessToken) return
    apiRequest<{ items: RoutingBankerRef[] }>('/api/v1/routing/bankers', { token: accessToken })
      .then((result) => setBankers(result.items))
      .catch(() => setBankers([]))
  }, [ready, allowed, accessToken])

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden

  const canEdit = hasMenu(menus, 'ROUTING', 'can_edit')

  return (
    <AppShell title="Routing" role={user.role} menus={menus}>
      <PageHeader />
      <ErrorAlert message={error} />
      <FilterBar
        onApply={() => void setFilters({ page: 1 })}
        onClear={() => void setFilters({ q: '', banker_user_id: '', status: '', page: 1 })}
        onReload={() => void load()}
      >
        <FormField label="Search">
          <Input
            value={filters.q}
            onChange={(event) => void setFilters({ q: event.target.value })}
            placeholder={`${merchantLabel()} code or name`}
            aria-label={`Search ${merchantLabel({ plural: true })}`}
          />
        </FormField>
        <FormField label={bankerLabel()}>
          <Select
            value={filters.banker_user_id}
            onChange={(event) => void setFilters({ banker_user_id: event.target.value, page: 1 })}
            aria-label={`Filter by ${bankerLabel()}`}
          >
            <option value="">All {bankerLabel({ plural: true })}</option>
            {bankers.map((ref) => (
              <option key={ref.id} value={ref.id}>
                {ref.username}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Status">
          <Select
            value={filters.status}
            onChange={(event) => void setFilters({ status: event.target.value, page: 1 })}
            aria-label="Filter by status"
          >
            <option value="">Active and Suspended</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="CLOSED">Closed</option>
          </Select>
        </FormField>
      </FilterBar>
      {loading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          columns={[
            { key: 'merchant', heading: merchantLabel().toUpperCase() },
            { key: 'status', heading: 'STATUS' },
            { key: 'deposit', heading: 'DEPOSIT MANAGED BY' },
            { key: 'withdrawal', heading: 'WITHDRAWAL ROUTING' },
            { key: 'default', heading: 'WITHDRAWALS LAND WITH' },
            { key: 'action', heading: '', align: 'right' },
          ]}
          rows={rows.map((row) => ({
            _rowKey: row.id,
            merchant: (
              <span>
                <span className="font-medium">{row.display_name}</span>
                <span className="ml-2 text-xs" style={{ color: 'var(--qp-text-muted)' }}>
                  {row.merchant_code}
                </span>
              </span>
            ),
            status: <StatusBadge status={row.status} />,
            deposit: describeBankers(row.bank_banker_mode, row.bank_bankers),
            withdrawal: describeBankers(row.payout_banker_mode, row.payout_bankers),
            default: row.default_payout_banker ? row.default_payout_banker.username : 'Super Admin queue',
            action: (
              <PrimaryButton type="button" onClick={() => setEditing(row)}>
                {canEdit ? 'Change' : 'View'}
              </PrimaryButton>
            ),
          }))}
          empty={<EmptyState message={`No ${merchantLabel({ plural: true }).toLowerCase()} match these filters.`} />}
          pagination={{ page: filters.page, page_size: filters.page_size, total }}
          onPage={(page) => void setFilters({ page })}
          onPageSize={(page_size) => void setFilters({ page_size, page: 1 })}
        />
      )}
      {editing ? (
        <RoutingDrawer
          key={editing.id}
          item={editing}
          bankers={bankers}
          canEdit={canEdit}
          accessToken={accessToken}
          onClose={() => setEditing(null)}
          onSaved={(next) => {
            setEditing(next)
            setRows((prev) => prev.map((row) => (row.id === next.id ? next : row)))
          }}
        />
      ) : null}
    </AppShell>
  )
}

function describeBankers(mode: BankBankerMode | PayoutBankerMode, list: RoutingBankerRef[]): string {
  if (mode === 'ALL') return `All ${bankerLabel({ plural: true })}`
  if (list.length <= 2) return list.map((ref) => ref.username).join(', ')
  return `${list.length} ${bankerLabel({ plural: true })}`
}

function RoutingDrawer({
  item,
  bankers,
  canEdit,
  accessToken,
  onClose,
  onSaved,
}: {
  item: MerchantRoutingItem
  bankers: RoutingBankerRef[]
  canEdit: boolean
  accessToken: string | null
  onClose: () => void
  onSaved: (next: MerchantRoutingItem) => void
}) {
  const [depositMode, setDepositMode] = useState<BankBankerMode>(item.bank_banker_mode)
  const [depositIds, setDepositIds] = useState<string[]>(item.bank_bankers.map((ref) => ref.id))
  const [payoutMode, setPayoutMode] = useState<PayoutBankerMode>(item.payout_banker_mode)
  const [payoutIds, setPayoutIds] = useState<string[]>(item.payout_bankers.map((ref) => ref.id))
  const [defaultMode, setDefaultMode] = useState<'queue' | 'direct'>(item.default_payout_banker ? 'direct' : 'queue')
  const [defaultId, setDefaultId] = useState<string>(item.default_payout_banker?.id ?? '')
  const [savingDeposit, setSavingDeposit] = useState(false)
  const [savingWithdrawal, setSavingWithdrawal] = useState(false)
  const [confirmNarrow, setConfirmNarrow] = useState(false)

  const toggle = (setter: (fn: (prev: string[]) => string[]) => void) => (id: string) =>
    setter((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]))

  /** Narrowing who manages deposits disables the removed Bankers' banks on this Exchange Master. */
  const narrowsDeposit =
    depositMode === 'SELECTED' &&
    (item.bank_banker_mode === 'ALL' || item.bank_bankers.some((ref) => !depositIds.includes(ref.id)))

  const saveDeposit = async () => {
    if (!accessToken || savingDeposit) return
    if (depositMode === 'SELECTED' && depositIds.length === 0) {
      toast.error(`Select at least one ${bankerLabel()}, or choose All ${bankerLabel({ plural: true })}.`)
      return
    }
    setSavingDeposit(true)
    try {
      const next = await apiRequest<MerchantRoutingItem>(`/api/v1/routing/merchants/${item.id}/deposit`, {
        method: 'PATCH',
        token: accessToken,
        body: { bank_banker_mode: depositMode, banker_user_ids: depositMode === 'SELECTED' ? depositIds : [] },
      })
      onSaved(next)
      toast.success('Deposit Managed By updated')
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.message : 'Could not save deposit routing')
    } finally {
      setSavingDeposit(false)
      setConfirmNarrow(false)
    }
  }

  const saveWithdrawal = async () => {
    if (!accessToken || savingWithdrawal) return
    if (payoutMode === 'SELECTED' && payoutIds.length === 0) {
      toast.error(`Select at least one ${bankerLabel()}, or choose All ${bankerLabel({ plural: true })}.`)
      return
    }
    if (defaultMode === 'direct' && !defaultId) {
      toast.error(`Select a ${bankerLabel()} for direct assign`)
      return
    }
    if (payoutMode === 'SELECTED' && defaultMode === 'direct' && !payoutIds.includes(defaultId)) {
      toast.error(`Default payout ${bankerLabel()} must be in the Selected ${bankerLabel({ plural: true })} allowlist.`)
      return
    }
    setSavingWithdrawal(true)
    try {
      const next = await apiRequest<MerchantRoutingItem>(`/api/v1/routing/merchants/${item.id}/withdrawal`, {
        method: 'PATCH',
        token: accessToken,
        body: {
          payout_banker_mode: payoutMode,
          banker_user_ids: payoutMode === 'SELECTED' ? payoutIds : [],
          default_payout_banker_user_id: defaultMode === 'direct' ? defaultId : null,
        },
      })
      onSaved(next)
      toast.success('Withdrawal routing updated')
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.message : 'Could not save withdrawal routing')
    } finally {
      setSavingWithdrawal(false)
    }
  }

  return (
    <Drawer isOpen onClose={onClose} title={`Routing — ${item.display_name} (${item.merchant_code})`} size="xl">
      <div className="space-y-6">
        <div>
          <BankAdminsFormSection
            mode={depositMode}
            selectedIds={depositIds}
            admins={bankers}
            onModeChange={setDepositMode}
            onToggleAdmin={toggle(setDepositIds)}
            disabled={!canEdit || savingDeposit}
            compact
          />
          {canEdit ? (
            <div className="mt-3 flex justify-end">
              <PrimaryButton
                type="button"
                disabled={savingDeposit}
                onClick={() => (narrowsDeposit ? setConfirmNarrow(true) : void saveDeposit())}
              >
                {savingDeposit ? 'Saving…' : 'Save deposit routing'}
              </PrimaryButton>
            </div>
          ) : null}
        </div>
        <div>
          <PayoutBankersFormSection
            mode={payoutMode}
            selectedIds={payoutIds}
            admins={bankers}
            defaultRoutingMode={defaultMode}
            defaultAdminId={defaultId}
            onModeChange={setPayoutMode}
            onToggleAdmin={toggle(setPayoutIds)}
            onDefaultRoutingModeChange={setDefaultMode}
            onDefaultAdminChange={setDefaultId}
            disabled={!canEdit || savingWithdrawal}
          />
          {canEdit ? (
            <div className="mt-3 flex justify-end">
              <PrimaryButton type="button" disabled={savingWithdrawal} onClick={() => void saveWithdrawal()}>
                {savingWithdrawal ? 'Saving…' : 'Save withdrawal routing'}
              </PrimaryButton>
            </div>
          ) : null}
        </div>
      </div>
      {confirmNarrow ? (
        <ConfirmDialog
          title="Narrow Deposit Managed By?"
          subtitle={`${bankerLabel({ plural: true })} no longer selected will have their banks disabled on this ${merchantLabel().toLowerCase()}.`}
          confirmLabel="Save"
          variant="danger"
          loading={savingDeposit}
          onConfirm={() => void saveDeposit()}
          onCancel={() => setConfirmNarrow(false)}
        />
      ) : null}
    </Drawer>
  )
}
