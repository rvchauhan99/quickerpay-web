'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs'
import type {
  BankAccountListItem,
  MerchantListItem,
  Pagination,
  PayoutAttachmentView,
  PayoutListItem,
} from '@quickerpay/shared-types'
import { PAYOUT_STATUSES } from '@quickerpay/shared-types'
import { toast } from 'sonner'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader, PrimaryButton, PageLoading } from '@/components/ui/PageHeader'
import { DataTable, EmptyState, ExportButton, FilterBar, StatusBadge, TableSkeleton } from '@/components/ui/FilterBar'
import { FormShell } from '@/components/forms/FormShell'
import { FormSection } from '@/components/forms/FormSection'
import { FormGrid } from '@/components/forms/FormGrid'
import { IconButton } from '@/components/ui/IconButton'
import { Eye, X, CheckCircle, Paperclip, ArrowLeftRight, UserPlus } from 'lucide-react'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { Select } from '@/components/forms/Select'
import { PayoutActionDialogs } from '@/components/forms/PayoutActionDialogs'
import { PayoutAssignDialog } from '@/components/forms/PayoutAssignDialog'
import { PayoutReassignDialog } from '@/components/forms/PayoutReassignDialog'
import { PayoutBankDetailsCell } from '@/components/forms/PayoutBankDetailsCell'
import { MoneyInput } from '@/components/forms/MoneyInput'
import { MerchantWithdrawalEntry } from '@/components/forms/MerchantWithdrawalEntry'
import { Button } from '@/components/ui/Button'
import { apiListRequest, apiRequest, ApiClientError } from '@/lib/api'
import { formatDateTimeIst } from '@/lib/datetime'
import { downloadExport } from '@/lib/export'
import { bankerLabel, merchantLabel } from '@/lib/labels'
import { canSeeMerchants } from '@/lib/merchant-visibility'
import { canAssignPayoutBanker } from '@/lib/payout-assign'
import { MoneyDisplay } from '@/lib/money'
import { fromMinor } from '@quickerpay/money'
import { hasMenu } from '@/lib/session'
import { isLabConsole } from '@/lib/lab'
import { SuperAdminDirectoryFilters, useSuperAdminDirectory } from '@/lib/useDirectory'
import { useTenantScreen } from '@/lib/useTenantScreen'
import { useQueueSync } from '@/lib/live/useQueueSync'

/** Date over time, each kept whole, so every status lists times the same way. */
function DateTimeCell({ value }: { value: string | null | undefined }) {
  const [date, time] = formatDateTimeIst(value).split(', ')
  return (
    <span className="inline-flex flex-col whitespace-nowrap">
      <span>{date}</span>
      {time ? <span>{time}</span> : null}
    </span>
  )
}

export default function PayoutPage() {
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('PAYOUT')
  const [filters, setFilters] = useQueryStates({
    date_from: parseAsString.withDefault(''),
    date_to: parseAsString.withDefault(''),
    status: parseAsString.withDefault('INITIATE'),
    q: parseAsString.withDefault(''),
    merchant_id: parseAsString.withDefault(''),
    banker_user_id: parseAsString.withDefault(''),
    unassigned: parseAsString.withDefault(''),
    assigned: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
    page_size: parseAsInteger.withDefault(10),
  })
  /** The pending queue hides Action Time and Reason: those only carry values once a row is actioned. */
  const isPendingView = filters.status === 'INITIATE'
  const [rows, setRows] = useState<PayoutListItem[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [rejectFor, setRejectFor] = useState<PayoutListItem | null>(null)
  const [successFor, setSuccessFor] = useState<PayoutListItem | null>(null)
  const [reassignFor, setReassignFor] = useState<PayoutListItem | null>(null)
  const [assignFor, setAssignFor] = useState<PayoutListItem[] | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [merchants, setMerchants] = useState<MerchantListItem[]>([])
  const [banks, setBanks] = useState<BankAccountListItem[]>([])
  const [creating, setCreating] = useState(false)
  const [merchantEntry, setMerchantEntry] = useState<'manual' | 'csv' | null>(null)
  const [createSubmitting, setCreateSubmitting] = useState(false)
  const [merchantId, setMerchantId] = useState('')
  const [amountMinor, setAmountMinor] = useState(0)
  const [beneficiaryName, setBeneficiaryName] = useState('')
  const [beneficiaryAccount, setBeneficiaryAccount] = useState('')
  const [sourceBankId, setSourceBankId] = useState('')
  const [assignAdminId, setAssignAdminId] = useState('')
  const [assignAmountMinor, setAssignAmountMinor] = useState(0)
  const [assigning, setAssigning] = useState(false)
  const didDefaultSaUnassigned = useRef(false)
  const didDefaultBankerAssigned = useRef(false)

  // Super Admin / Admin: empty URL param means unassigned queue (never All). Explicit `all` browses everything.
  // Assigned=true is In Process Withdrawal — do not force unassigned.
  // MERCHANT: Banker assignment filter All / Assigned / Not assigned (read-only; no dual nav).
  // BANKER: one Pending Withdrawal link defaults to assigned=true (SQL scopes banker_user_id = self).
  const canAssign = canAssignPayoutBanker(user?.role)
  const isMerchant = user?.role === 'MERCHANT'
  const isBanker = user?.role === 'BANKER'
  const assignedOnly = filters.assigned === 'true'
  const merchantUnassignedOnly = isMerchant && filters.unassigned === 'true'
  const saUnassignedOnly =
    canAssign && filters.unassigned !== 'all' && !assignedOnly

  /* Row selection for "assign these to a Banker". This is the Unassigned queue's tool
     (`?unassigned=true`), matching the spec; the All-records browse view keeps its
     documented column list. Only rows the API would accept are tickable: an unassigned
     INITIATE. Selection is pruned to what is on screen, so a filter change or a live
     refresh cannot leave a stale id in the batch. */
  const canAssignRows = canAssign && saUnassignedOnly && hasMenu(menus, 'PAYOUT', 'can_approve')
  const selectableIds = canAssignRows
    ? rows.filter((row) => row.status === 'INITIATE' && !row.banker_user_id).map((row) => row.id)
    : []
  const selectedRows = rows.filter((row) => selectedIds.includes(row.id))
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id))
  const someSelected = selectableIds.some((id) => selectedIds.includes(id))

  const toggleRow = (id: string) => {
    setSelectedIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
  }
  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : selectableIds)
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    query.set('page', String(filters.page))
    query.set('page_size', String(filters.page_size))
    if (filters.status) query.set('status', filters.status)
    if (filters.date_from) query.set('date_from', filters.date_from)
    if (filters.date_to) query.set('date_to', filters.date_to)
    if (filters.q) query.set('q', filters.q)
    if (filters.merchant_id) query.set('merchant_id', filters.merchant_id)
    if (filters.banker_user_id) query.set('banker_user_id', filters.banker_user_id)
    if (saUnassignedOnly || merchantUnassignedOnly) query.set('unassigned', 'true')
    if (assignedOnly) query.set('assigned', 'true')
    try {
      const result = await apiListRequest<PayoutListItem>(`/api/v1/payout?${query}`)
      setRows(result.items)
      setPagination(result.pagination)
    } catch (caught) {
      setError(caught instanceof ApiClientError ? `${caught.message}${caught.requestId ? ` (${caught.requestId})` : ''}` : 'Could not load')
    } finally {
      setLoading(false)
    }
  }, [filters.page, filters.page_size, filters.status, filters.date_from, filters.date_to, filters.q, filters.merchant_id, filters.banker_user_id, saUnassignedOnly, merchantUnassignedOnly, assignedOnly])

  useEffect(() => {
    if (ready && allowed) void load()
  }, [ready, allowed, load])

  // A filter change, a page change or a live refresh can remove a ticked row.
  useEffect(() => {
    const assignable = new Set(
      rows.filter((row) => row.status === 'INITIATE' && !row.banker_user_id).map((row) => row.id),
    )
    setSelectedIds((current) => {
      const next = current.filter((id) => assignable.has(id))
      return next.length === current.length ? current : next
    })
  }, [rows])

  useEffect(() => {
    if (!ready || !user || !canAssign || didDefaultSaUnassigned.current) return
    if (filters.assigned === 'true') return
    didDefaultSaUnassigned.current = true
    if (filters.unassigned === 'all') return
    void setFilters({ unassigned: 'true', status: filters.status || 'INITIATE', page: 1 })
  }, [ready, user, canAssign, setFilters, filters.unassigned, filters.status, filters.assigned])

  // Banker: always open assigned-to-self queue (SQL already scopes banker_user_id = self).
  useEffect(() => {
    if (!ready || !user || !isBanker || didDefaultBankerAssigned.current) return
    didDefaultBankerAssigned.current = true
    if (filters.assigned === 'true') return
    void setFilters({ assigned: 'true', unassigned: '', status: filters.status || 'INITIATE', page: 1 })
  }, [ready, user, isBanker, setFilters, filters.assigned, filters.status])

  const { pendingOnPage1 } = useQueueSync({
    entity: 'payout',
    enabled: ready && allowed,
    accessToken,
    statusFilter: filters.status,
    page: filters.page,
    pageSize: filters.page_size,
    query: {
      date_from: filters.date_from || undefined,
      date_to: filters.date_to || undefined,
      q: filters.q || undefined,
      merchant_id: filters.merchant_id || undefined,
      banker_user_id: filters.banker_user_id || undefined,
      unassigned: saUnassignedOnly || merchantUnassignedOnly ? 'true' : undefined,
      assigned: assignedOnly ? 'true' : undefined,
    },
    rows,
    setRows,
    pagination,
    setPagination,
    unassignedFilter: saUnassignedOnly,
    newestFirst: filters.status !== 'INITIATE',
  })

  useEffect(() => {
    if (!accessToken || !allowed) return
    if (hasMenu(menus, 'PAYOUT', 'can_create') && canSeeMerchants(user?.role)) {
      void apiListRequest<MerchantListItem>('/api/v1/merchants?status=ACTIVE&page_size=100', {
        token: accessToken,
      })
        .then((result) => setMerchants(result.items))
        .catch((caught) => {
          setError(
            caught instanceof ApiClientError
              ? caught.displayMessage()
              : `Could not load ${merchantLabel({ plural: true })}`,
          )
        })
    }
    if (user?.role !== 'MERCHANT' && (hasMenu(menus, 'PAYOUT', 'can_create') || hasMenu(menus, 'PAYOUT', 'can_edit'))) {
      void apiListRequest<BankAccountListItem>('/api/v1/bank-accounts?page_size=100', { token: accessToken })
        .then((result) => setBanks(result.items.filter((row) => row.status === 'ACTIVE')))
        .catch((caught) => {
          setError(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not load banks')
        })
    }
  }, [accessToken, allowed, menus, user?.role])

  const { isSuperAdmin, canFilterMerchants, admins, merchants: directoryMerchants } = useSuperAdminDirectory(accessToken, user?.role)

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden

  const createMerchants = merchants.length > 0 ? merchants : directoryMerchants.filter((row) => row.status === 'ACTIVE')
  const activeAdmins = admins.filter((row) => row.role === 'BANKER' && row.status === 'ACTIVE')
  const adminUsernameById = new Map(admins.map((admin) => [admin.id, admin.username]))

  const handleClearFilters = () => {
    void setFilters({
      date_from: '',
      date_to: '',
      status: 'INITIATE',
      q: '',
      merchant_id: '',
      banker_user_id: '',
      unassigned: canAssign ? 'true' : '',
      assigned: '',
      page: 1,
    })
  }

  const handleBulkAssign = async () => {
    if (!accessToken || !assignAdminId || assignAmountMinor <= 0 || assigning) return
    setAssigning(true)
    try {
      const result = await apiRequest<{
        assigned_ids: string[]
        assigned_amount_minor: number
        remaining_amount_minor: number
      }>('/api/v1/payout/bulk-assign', {
        method: 'POST',
        token: accessToken,
        body: { banker_user_id: assignAdminId, amount_minor: assignAmountMinor },
      })
      toast.success(
        result.assigned_ids.length === 0
          ? 'No unassigned pay-outs fit that amount'
          : `Assigned ${result.assigned_ids.length} pay-out(s) (${fromMinor(BigInt(result.assigned_amount_minor))})`,
      )
      setAssignAmountMinor(0)
      await load()
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not bulk-assign')
    } finally {
      setAssigning(false)
    }
  }

  const handleViewAttachment = async (row: PayoutListItem) => {
    if (!accessToken || !row.has_attachment) return
    try {
      const view = await apiRequest<PayoutAttachmentView>(`/api/v1/payout/${row.id}/attachment`, {
        token: accessToken,
      })
      window.open(view.url, '_blank', 'noopener,noreferrer')
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not open attachment')
    }
  }

  const handleCreate = async () => {
    if (!accessToken || amountMinor <= 0 || !beneficiaryName || !beneficiaryAccount || !sourceBankId || createSubmitting) return
    if (!merchantId) {
      toast.error(`Select an ${merchantLabel()}`)
      return
    }
    setCreateSubmitting(true)
    try {
      await apiRequest('/api/v1/payout', {
        method: 'POST',
        token: accessToken,
        body: {
          merchant_id: merchantId,
          amount_minor: amountMinor,
          beneficiary_name: beneficiaryName,
          beneficiary_account: beneficiaryAccount,
          source_bank_account_id: sourceBankId,
        },
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      })
      setCreating(false)
      setMerchantId('')
      setAmountMinor(0)
      setBeneficiaryName('')
      setBeneficiaryAccount('')
      setSourceBankId('')
      toast.success('Pay-out created')
      await setFilters({ status: 'INITIATE', page: 1 })
      await load()
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not create pay-out')
    } finally {
      setCreateSubmitting(false)
    }
  }

  const payoutTitle =
    isMerchant || isBanker || !assignedOnly ? 'Pending Withdrawal' : 'In Process Withdrawal'
  const canMerchantEnter = isMerchant && hasMenu(menus, 'PAYOUT', 'can_create')
  const merchantAssignmentValue = assignedOnly
    ? 'assigned'
    : merchantUnassignedOnly
      ? 'unassigned'
      : 'all'

  return (
    <AppShell title={payoutTitle} role={user.role} menus={menus}>
      <PageHeader
        action={
          canMerchantEnter ? (
            <span className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setMerchantEntry('csv')}>
                Bulk Upload CSV
              </Button>
              <PrimaryButton onClick={() => setMerchantEntry('manual')}>New Withdrawal</PrimaryButton>
            </span>
          ) : hasMenu(menus, 'PAYOUT', 'can_create') &&
            isLabConsole() &&
            user.role !== 'SUPER_ADMIN' &&
            user.role !== 'MERCHANT' ? (
            <PrimaryButton onClick={() => setCreating(true)}>Create</PrimaryButton>
          ) : null
        }
      />
      {canMerchantEnter && merchantEntry && accessToken ? (
        <div className="mb-qp-gap">
          <MerchantWithdrawalEntry
            key={merchantEntry}
            mode={merchantEntry}
            accessToken={accessToken}
            onClose={() => setMerchantEntry(null)}
            onCreated={async () => {
              await setFilters({ status: 'INITIATE', page: 1 })
              await load()
            }}
          />
        </div>
      ) : null}
      {pendingOnPage1 > 0 && filters.page > 1 ? (
        <div className="mb-2 rounded border border-[var(--qp-warning-border)] bg-qp-warning-bg px-3 py-2 text-sm text-qp-warning">
          {pendingOnPage1} new pay-out{pendingOnPage1 === 1 ? '' : 's'} on page 1.{' '}
          <button
            type="button"
            className="font-semibold text-qp-primary underline-offset-2 hover:underline"
            onClick={() => void setFilters({ page: 1 })}
            aria-label="Go to page 1"
          >
            Go to page 1
          </button>
        </div>
      ) : null}
      <FilterBar
        onApply={() => void load()}
        onClear={handleClearFilters}
        onReload={() => void load()}
        actions={
          <ExportButton
            disabled={rows.length === 0}
            canExport={hasMenu(menus, 'PAYOUT', 'can_export')}
            onExport={() => {
              const query = new URLSearchParams()
              if (filters.status) query.set('status', filters.status)
              if (filters.date_from) query.set('date_from', filters.date_from)
              if (filters.date_to) query.set('date_to', filters.date_to)
              if (filters.q) query.set('q', filters.q)
              if (filters.merchant_id) query.set('merchant_id', filters.merchant_id)
              if (filters.banker_user_id) query.set('banker_user_id', filters.banker_user_id)
              if (saUnassignedOnly || merchantUnassignedOnly) query.set('unassigned', 'true')
              if (assignedOnly) query.set('assigned', 'true')
              void downloadExport(`/api/v1/payout/export?${query}`, accessToken, 'payouts.csv')
            }}
          />
        }
      >
        <FormField label="From Date">
          <Input type="date" value={filters.date_from} onChange={(event) => void setFilters({ date_from: event.target.value })} aria-label="Start Date" />
        </FormField>
        <FormField label="To Date">
          <Input type="date" value={filters.date_to} onChange={(event) => void setFilters({ date_to: event.target.value })} aria-label="End Date" />
        </FormField>
        <FormField label="Status">
          <Select value={filters.status} onChange={(event) => void setFilters({ status: event.target.value })} aria-label="Status">
            <option value="">All statuses</option>
            {PAYOUT_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Search">
          <Input placeholder="Gateway Ref. No / UTR" value={filters.q} onChange={(event) => void setFilters({ q: event.target.value })} aria-label="Search" />
        </FormField>
        {canAssign ? (
          <FormField label="Queue">
            <Select
              value={assignedOnly ? 'assigned' : filters.unassigned === 'all' ? 'all' : 'true'}
              onChange={(event) => {
                const value = event.target.value
                if (value === 'assigned') {
                  void setFilters({
                    assigned: 'true',
                    unassigned: '',
                    status: 'INITIATE',
                    page: 1,
                  })
                  return
                }
                void setFilters({
                  assigned: '',
                  unassigned: value,
                  status: value === 'true' ? 'INITIATE' : filters.status || 'INITIATE',
                  page: 1,
                })
              }}
              aria-label="Assignment queue"
            >
              <option value="true">Unassigned only</option>
              <option value="assigned">Assigned (In Process)</option>
              <option value="all">All records</option>
            </Select>
          </FormField>
        ) : null}
        {isMerchant ? (
          <FormField label="Banker assignment">
            <Select
              value={merchantAssignmentValue}
              onChange={(event) => {
                const value = event.target.value
                if (value === 'assigned') {
                  void setFilters({
                    assigned: 'true',
                    unassigned: '',
                    status: 'INITIATE',
                    page: 1,
                  })
                  return
                }
                if (value === 'unassigned') {
                  void setFilters({
                    assigned: '',
                    unassigned: 'true',
                    status: 'INITIATE',
                    page: 1,
                  })
                  return
                }
                void setFilters({
                  assigned: '',
                  unassigned: '',
                  status: 'INITIATE',
                  page: 1,
                })
              }}
              aria-label="Banker assignment"
            >
              <option value="all">All</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Not assigned</option>
            </Select>
          </FormField>
        ) : null}
        {canFilterMerchants ? (
          <SuperAdminDirectoryFilters
            admins={admins}
            merchants={directoryMerchants.length > 0 ? directoryMerchants : merchants}
            adminId={filters.banker_user_id}
            merchantId={filters.merchant_id}
            showAdmin={isSuperAdmin}
            onAdminChange={isSuperAdmin ? (value) => void setFilters({ banker_user_id: value, page: 1 }) : undefined}
            onMerchantChange={(value) => void setFilters({ merchant_id: value, page: 1 })}
          />
        ) : null}
      </FilterBar>
      {canAssignRows ? (
        <div
          className="mb-qp-gap flex flex-wrap items-end gap-2 rounded border px-3 py-2"
          style={{ borderColor: 'var(--qp-border)', backgroundColor: 'var(--qp-card)' }}
          role="toolbar"
          aria-label="Assign unassigned pay-outs"
        >
          <span className="self-center text-xs font-medium" style={{ color: 'var(--qp-text-primary)' }}>
            Assign by amount
          </span>
          <div className="min-w-[9rem] flex-1 sm:max-w-[14rem]">
            <label className="mb-0.5 block text-[11px]" style={{ color: 'var(--qp-text-muted)' }}>
              {bankerLabel()}
            </label>
            <Select
              value={assignAdminId}
              onChange={(event) => setAssignAdminId(event.target.value)}
              aria-label={`Assign ${bankerLabel()}`}
            >
              <option value="">Select {bankerLabel()}</option>
              {activeAdmins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.username}
                </option>
              ))}
            </Select>
          </div>
          <div className="min-w-[8rem] flex-1 sm:max-w-[11rem]">
            <label
              className="mb-0.5 block text-[11px]"
              style={{ color: 'var(--qp-text-muted)' }}
              title="Assign oldest unassigned rows whose sum stays within this amount (FIFO)"
            >
              Amount cap
            </label>
            <MoneyInput id="bulk-assign-amount" valueMinor={assignAmountMinor} onChangeMinor={setAssignAmountMinor} />
          </div>
          <Button
            variant="primary"
            disabled={assigning}
            onClick={() => void handleBulkAssign()}
          >
            {assigning ? 'Assigning…' : 'Assign by amount'}
          </Button>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <span className="text-[11px]" style={{ color: 'var(--qp-text-muted)' }}>
              {selectedIds.length > 0
                ? `${selectedIds.length} selected`
                : selectableIds.length > 0
                  ? 'Tick rows to assign'
                  : null}
            </span>
            {selectableIds.length > 0 ? (
              <Button
                variant="secondary"
                disabled={selectedRows.length === 0}
                onClick={() => setAssignFor(selectedRows)}
              >
                {selectedRows.length > 0
                  ? `Assign ${selectedRows.length} selected`
                  : `Assign selected`}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {creating && isLabConsole() && canFilterMerchants && user.role !== 'SUPER_ADMIN' ? (
        <div className="mb-qp-gap">
          <FormShell title="Create Pay-Out" submitLabel="Create" onCancel={() => setCreating(false)} onSubmit={() => void handleCreate()}>
            <FormSection title="Request">
              <FormGrid>
                <FormField label={merchantLabel()} required>
                  <Select value={merchantId} onChange={(event) => setMerchantId(event.target.value)} aria-label={merchantLabel()}>
                    <option value="">{`Select ${merchantLabel()}`}</option>
                    {createMerchants.map((merchant) => (
                      <option key={merchant.id} value={merchant.id}>
                        {merchant.merchant_code} — {merchant.display_name}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Amount" required>
                  <MoneyInput id="payout-amount" valueMinor={amountMinor} onChangeMinor={setAmountMinor} />
                </FormField>
                <FormField label="Source bank" required>
                  <Select value={sourceBankId} onChange={(event) => setSourceBankId(event.target.value)} aria-label="Source bank">
                    <option value="">Select bank</option>
                    {banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.label} {bank.account_number_masked ?? ''}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Beneficiary name" required>
                  <Input value={beneficiaryName} onChange={(event) => setBeneficiaryName(event.target.value)} />
                </FormField>
                <FormField label="Beneficiary account" required>
                  <Input value={beneficiaryAccount} onChange={(event) => setBeneficiaryAccount(event.target.value)} />
                </FormField>
              </FormGrid>
            </FormSection>
          </FormShell>
        </div>
      ) : null}
      {loading ? <TableSkeleton /> : (
        <DataTable
          columns={[
            ...(canAssignRows
              ? [
                  {
                    key: 'select',
                    width: '2.25rem',
                    heading: (
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer rounded align-middle"
                        checked={allSelected}
                        ref={(element) => {
                          if (element) element.indeterminate = someSelected && !allSelected
                        }}
                        onChange={toggleAll}
                        aria-label="Select all unassigned pay-outs on this page"
                      />
                    ),
                  },
                ]
              : []),
            ...(canFilterMerchants ? [{ key: 'merchant', heading: merchantLabel().toUpperCase() }] : []),
            ...(isSuperAdmin ? [{ key: 'admin', heading: 'Banker' }] : []),
            { key: 'amount', heading: 'AMOUNT' },
            { key: 'utr', heading: 'UTR' },
            { key: 'created', heading: 'CREATED' },
            ...(isMerchant ? [{ key: 'assignment', heading: 'ASSIGNMENT' }] : []),
            { key: 'bank', heading: 'BANK DETAILS' },
            { key: 'status', heading: 'STATUS' },
            ...(isPendingView
              ? []
              : [
                  { key: 'actionTime', heading: 'ACTION TIME' },
                  { key: 'reason', heading: 'REASON' },
                ]),
            { key: 'actions', heading: 'ACTION', nowrap: true, sticky: 'right' as const },
          ]}
          rows={rows.map((row) => ({
            ...(canAssignRows
              ? {
                  select:
                    row.status === 'INITIATE' && !row.banker_user_id ? (
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer rounded align-middle"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select pay-out ${row.reference}`}
                      />
                    ) : null,
                }
              : {}),
            ...(canFilterMerchants
              ? {
                  merchant: row.merchant_display_name?.trim() || '—',
                }
              : {}),
            ...(isSuperAdmin
              ? {
                  admin: row.banker_user_id
                    ? (adminUsernameById.get(row.banker_user_id) ?? '—')
                    : '—',
                }
              : {}),
            amount: <MoneyDisplay amountMinor={row.amount_minor} />,
            utr: row.utr ?? '—',
            created:
              row.source === 'API' || row.source === 'MERCHANT' ? (
                <span className="flex flex-col">
                  <DateTimeCell value={row.created_at} />
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--qp-primary)' }}>
                    {row.source === 'API' ? 'API' : merchantLabel()}
                  </span>
                </span>
              ) : (
                <DateTimeCell value={row.created_at} />
              ),
            ...(isMerchant
              ? {
                  assignment: row.banker_user_id ? 'Assigned' : 'Not assigned',
                }
              : {}),
            bank: <PayoutBankDetailsCell row={row} />,
            status: <StatusBadge status={row.status} />,
            actionTime: <DateTimeCell value={row.action_at} />,
            reason:
              row.status === 'REJECTED' && row.failure_reason ? (
                <span className="mx-auto block w-max max-w-[180px] [overflow-wrap:anywhere]">{row.failure_reason}</span>
              ) : (
                '—'
              ),
            actions: (
              <span className="flex items-center gap-1">
                <IconButton href={`/payout/${row.id}`} icon={<Eye size={15} strokeWidth={1.75} />} tooltip="View details" />
                {row.has_attachment ? (
                  <IconButton
                    variant="secondary"
                    icon={<Paperclip size={15} strokeWidth={1.75} />}
                    tooltip="View attachment"
                    onClick={() => void handleViewAttachment(row)}
                  />
                ) : null}
                {row.status === 'INITIATE' ? (
                  <>
                    {canAssign &&
                    !row.banker_user_id &&
                    hasMenu(menus, 'PAYOUT', 'can_approve') ? (
                      <IconButton
                        variant="secondary"
                        icon={<UserPlus size={15} strokeWidth={1.75} />}
                        tooltip={`Assign ${bankerLabel()}`}
                        onClick={() => setAssignFor([row])}
                      />
                    ) : null}
                    {canAssign &&
                    row.banker_user_id &&
                    hasMenu(menus, 'PAYOUT', 'can_approve') ? (
                      <IconButton
                        variant="secondary"
                        icon={<ArrowLeftRight size={15} strokeWidth={1.75} />}
                        tooltip={`Reassign ${bankerLabel()}`}
                        onClick={() => setReassignFor(row)}
                      />
                    ) : null}
                    {hasMenu(menus, 'PAYOUT', 'can_edit') ? (
                      <IconButton
                        variant="primary"
                        icon={<CheckCircle size={15} strokeWidth={1.75} />}
                        tooltip="Accept"
                        onClick={() => setSuccessFor(row)}
                      />
                    ) : null}
                    {hasMenu(menus, 'PAYOUT', 'can_edit') ? (
                      <IconButton
                        variant="danger"
                        icon={<X size={15} strokeWidth={1.75} />}
                        tooltip="Reject"
                        onClick={() => setRejectFor(row)}
                      />
                    ) : null}
                  </>
                ) : null}
              </span>
            ),
          }))}
          empty={<EmptyState message="No Pay-Out requests found" />}
          pagination={pagination ?? undefined}
          onPage={(page) => void setFilters({ page })}
          onPageSize={(size) => void setFilters({ page_size: size, page: 1 })}
        />
      )}
      {accessToken ? (
        <>
          <PayoutActionDialogs
            acceptFor={successFor}
            rejectFor={rejectFor}
            accessToken={accessToken}
            onCloseAccept={() => setSuccessFor(null)}
            onCloseReject={() => setRejectFor(null)}
            onAccepted={load}
            onRejected={load}
          />
          <PayoutReassignDialog
            row={reassignFor}
            assignees={activeAdmins}
            accessToken={accessToken}
            onClose={() => setReassignFor(null)}
            onReassigned={load}
          />
          <PayoutAssignDialog
            rows={assignFor ?? []}
            assignees={activeAdmins}
            accessToken={accessToken}
            defaultAssigneeId={assignAdminId}
            onClose={() => setAssignFor(null)}
            onAssigned={async () => {
              setSelectedIds([])
              await load()
            }}
          />
        </>
      ) : null}
    </AppShell>
  )
}
