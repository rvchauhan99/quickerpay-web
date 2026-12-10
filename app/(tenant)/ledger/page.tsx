'use client'

import { useCallback, useEffect, useState } from 'react'
import { parseAsBoolean, parseAsInteger, parseAsString, useQueryStates } from 'nuqs'
import type { BankAccountListItem, LedgerAdjustment, LedgerStatement, UserListItem } from '@quickerpay/shared-types'
import { LEDGER_DIRECTIONS, LEDGER_EVENT_TYPES } from '@quickerpay/shared-types'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader, PrimaryButton, ErrorAlert, PageLoading } from '@/components/ui/PageHeader'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, EmptyState, ExportButton, FilterBar, TableSkeleton } from '@/components/ui/FilterBar'
import { FormGrid } from '@/components/forms/FormGrid'
import { FormSection } from '@/components/forms/FormSection'
import { FormShell } from '@/components/forms/FormShell'
import { Checkbox } from '@/components/forms/Checkbox'
import { Input } from '@/components/forms/Input'
import { Select } from '@/components/forms/Select'
import { FormField } from '@/components/forms/FormField'
import { MoneyInput } from '@/components/forms/MoneyInput'
import { toast } from 'sonner'
import { apiListRequest, apiRequest, ApiClientError, formError } from '@/lib/api'
import { formatDateTimeIst } from '@/lib/datetime'
import { downloadExport } from '@/lib/export'
import { bankerLabel } from '@/lib/labels'
import { MoneyDisplay } from '@/lib/money'
import { useTenantScreen } from '@/lib/useTenantScreen'

export default function LedgerPage() {
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('LEDGER')
  const [filters, setFilters] = useQueryStates({
    date_from: parseAsString.withDefault(''),
    date_to: parseAsString.withDefault(''),
    account_kind: parseAsString.withDefault('BANKER'),
    owner_user_id: parseAsString.withDefault(''),
    bank_account_id: parseAsString.withDefault(''),
    party_id: parseAsString.withDefault(''),
    merchant_id: parseAsString.withDefault(''),
    agent_user_id: parseAsString.withDefault(''),
    q: parseAsString.withDefault(''),
    event_type: parseAsString.withDefault(''),
    direction: parseAsString.withDefault(''),
    show_deleted_unclaimed: parseAsBoolean.withDefault(false),
    page: parseAsInteger.withDefault(1),
    page_size: parseAsInteger.withDefault(100),
  })
  const [admins, setAdmins] = useState<UserListItem[]>([])
  /** ACTIVE Super Admin id for Adjust Balance when viewing My Account. */
  const [myAccountOwnerId, setMyAccountOwnerId] = useState<string | null>(null)
  const [parties, setParties] = useState<Array<{ id: string; party_code: string; display_name: string }>>([])
  const [exchanges, setExchanges] = useState<Array<{ id: string; merchant_code: string; legal_name: string }>>([])
  const [agents, setAgents] = useState<Array<{ id: string; username: string; display_name: string | null }>>([])
  const [banks, setBanks] = useState<BankAccountListItem[]>([])
  const [statement, setStatement] = useState<LedgerStatement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [amountMinor, setAmountMinor] = useState(0)
  const [direction, setDirection] = useState<'CREDIT' | 'DEBIT'>('CREDIT')
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState<LedgerAdjustment | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isWide = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.role === 'AUDITOR'
  const isSuperAdmin = user?.role === 'SUPER_ADMIN'
  const canPickMyAccount = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN'
  /** SA/Admin pick in Account dropdown; Auditor may open via dashboard drill. */
  const canViewMyAccount = canPickMyAccount || user?.role === 'AUDITOR'
  const isMerchant = user?.role === 'MERCHANT'
  /** CHECK column (cross-verify flag): platform team only. The API re-checks the role. */
  const canCheck = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN'
  const [checkBusy, setCheckBusy] = useState<Set<string>>(() => new Set())

  const setRowChecked = useCallback((rowId: string, checked: boolean) => {
    setStatement((current) =>
      current ? { ...current, lines: current.lines.map((line) => (line.id === rowId ? { ...line, checked } : line)) } : current,
    )
  }, [])

  const toggleCheck = useCallback(
    async (rowId: string, checked: boolean) => {
      setRowChecked(rowId, checked)
      setCheckBusy((busy) => new Set(busy).add(rowId))
      try {
        await apiRequest('/api/v1/ledger/checks', { method: 'PUT', body: { row_id: rowId, checked } })
      } catch (caught) {
        setRowChecked(rowId, !checked)
        toast.error(caught instanceof ApiClientError ? caught.message : 'Could not update check')
      } finally {
        setCheckBusy((busy) => {
          const next = new Set(busy)
          next.delete(rowId)
          return next
        })
      }
    },
    [setRowChecked],
  )

  const load = useCallback(async () => {
    if (!isMerchant) {
      if (isWide && filters.account_kind === 'MY_ACCOUNT' && !canViewMyAccount) {
        setStatement(null)
        setError('My Account is available to Super Admin and Admin only')
        return
      }
      const holderMissing =
        isWide &&
        filters.account_kind === 'BANKER' &&
        !filters.owner_user_id &&
        !filters.bank_account_id
      const otherMissing =
        isWide &&
        ((filters.account_kind === 'PARTY' && !filters.party_id) ||
          (filters.account_kind === 'EXCHANGE' && !filters.merchant_id) ||
          (filters.account_kind === 'AGENT' && !filters.agent_user_id))
      if (holderMissing || otherMissing) {
        setStatement(null)
        setError('Pick an account')
        return
      }
    }
    setLoading(true)
    setError(null)
    const query = new URLSearchParams()
    if (filters.date_from) query.set('date_from', filters.date_from)
    if (filters.date_to) query.set('date_to', filters.date_to)
    if (filters.q) query.set('q', filters.q)
    query.set('page', String(filters.page))
    query.set('page_size', String(filters.page_size))
    try {
      if (isMerchant) {
        setStatement(await apiRequest<LedgerStatement>(`/api/v1/ledger/exchange?${query}`))
      } else {
        if (filters.event_type) query.set('event_type', filters.event_type)
        if (filters.direction) query.set('direction', filters.direction)
        if (filters.show_deleted_unclaimed) query.set('show_deleted_unclaimed', 'true')
        if (filters.account_kind === 'MY_ACCOUNT') {
          query.set('my_account', '1')
        } else if (!isWide || filters.account_kind === 'BANKER') {
          if (filters.owner_user_id) query.set('owner_user_id', filters.owner_user_id)
          if (filters.bank_account_id) query.set('bank_account_id', filters.bank_account_id)
        } else if (filters.account_kind === 'PARTY' && filters.party_id) query.set('party_id', filters.party_id)
        else if (filters.account_kind === 'EXCHANGE' && filters.merchant_id) query.set('merchant_id', filters.merchant_id)
        else if (filters.account_kind === 'AGENT' && filters.agent_user_id) query.set('agent_user_id', filters.agent_user_id)
        setStatement(await apiRequest<LedgerStatement>(`/api/v1/ledger?${query}`))
      }
    } catch (caught) {
      setError(caught instanceof ApiClientError ? `${caught.message}${caught.requestId ? ` (${caught.requestId})` : ''}` : 'Could not load ledger')
    } finally {
      setLoading(false)
    }
  }, [isWide, isMerchant, canViewMyAccount, filters])

  useEffect(() => {
    if (!ready || !allowed) return
    if (isMerchant) {
      void load()
      return
    }
    if (isWide) {
      void apiListRequest<UserListItem>('/api/v1/users?role=BANKER&page_size=100')
        .then((result) => setAdmins(result.items))
        .catch(() => setAdmins([]))
      if (canPickMyAccount) {
        const selfId = user?.role === 'SUPER_ADMIN' ? user.id : null
        void apiListRequest<UserListItem>('/api/v1/users?role=SUPER_ADMIN&page_size=25')
          .then((result) => {
            setMyAccountOwnerId(result.items[0]?.id ?? selfId)
          })
          .catch(() => setMyAccountOwnerId(selfId))
      } else {
        setMyAccountOwnerId(null)
      }
      void apiListRequest<{ id: string; party_code: string; display_name: string }>('/api/v1/parties?page_size=100')
        .then((result) => setParties(result.items))
        .catch(() => setParties([]))
      void apiListRequest<{ id: string; merchant_code: string; legal_name: string }>('/api/v1/merchants?page_size=100')
        .then((result) => setExchanges(result.items))
        .catch(() => setExchanges([]))
      void apiListRequest<{ id: string; username: string; display_name: string | null }>('/api/v1/agents?page_size=100')
        .then((result) => setAgents(result.items))
        .catch(() => setAgents([]))
    }
    void apiListRequest<BankAccountListItem>('/api/v1/bank-accounts?page_size=100')
      .then((result) => setBanks(result.items))
      .catch(() => setBanks([]))
    void load()
  }, [ready, allowed, isWide, isMerchant, canPickMyAccount, user, load])

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden

  const title = isMerchant
    ? statement
      ? `Exchange Ledger - ${statement.owner_display_name ?? user.display_name}`
      : 'Exchange Ledger'
    : filters.account_kind === 'MY_ACCOUNT'
      ? statement
        ? `My Account - ${statement.owner_display_name ?? 'Super Admin'}`
        : 'My Account'
      : statement
        ? `Ledger - ${statement.owner_display_name ?? user.display_name} - (${user.username})`
        : 'Ledger'

  const adjustOwnerId =
    filters.account_kind === 'MY_ACCOUNT' ? myAccountOwnerId : filters.owner_user_id || null

  const handleCreate = async () => {
    if (!accessToken || !adjustOwnerId || submitting) return
    setSubmitting(true)
    try {
      const created = await apiRequest<LedgerAdjustment>('/api/v1/ledger/adjustments', {
        method: 'POST',
        token: accessToken,
        body: { owner_user_id: adjustOwnerId, amount_minor: amountMinor, direction, reason },
      })
      setAdjustOpen(false)
      setPending(created)
    } catch (caught) {
      toast.error(formError(caught, 'Could not create adjustment').banner)
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async () => {
    if (!accessToken || !pending || submitting) return
    setSubmitting(true)
    try {
      await apiRequest(`/api/v1/ledger/adjustments/${pending.id}/approve`, {
        method: 'POST',
        token: accessToken,
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      })
      setPending(null)
      toast.success('Adjustment approved')
      await load()
    } catch (caught) {
      toast.error(formError(caught, 'Could not approve').banner)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppShell title={title} role={user.role} menus={menus}>
      <PageHeader
        action={
          !isMerchant && isSuperAdmin && adjustOwnerId ? (
            <PrimaryButton onClick={() => setAdjustOpen(true)}>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Adjust Balance
            </PrimaryButton>
          ) : null
        }
      />
      <FilterBar
        onApply={() => void setFilters({ page: 1 })}
        onClear={() => {
          void setFilters({
            date_from: '',
            date_to: '',
            account_kind: 'BANKER',
            owner_user_id: '',
            bank_account_id: '',
            party_id: '',
            merchant_id: '',
            agent_user_id: '',
            q: '',
            event_type: '',
            direction: '',
            show_deleted_unclaimed: false,
            page: 1,
            page_size: 100,
          })
        }}
        onReload={() => void load()}
        actions={
          <ExportButton
            disabled={!statement || statement.pagination.total === 0}
            onExport={() => {
              const query = new URLSearchParams()
              if (filters.date_from) query.set('date_from', filters.date_from)
              if (filters.date_to) query.set('date_to', filters.date_to)
              if (filters.q) query.set('q', filters.q)
              if (isMerchant) {
                void downloadExport(`/api/v1/ledger/exchange/export?${query}`, accessToken, 'exchange-ledger.csv')
                return
              }
              if (filters.account_kind === 'MY_ACCOUNT') query.set('my_account', '1')
              if (filters.owner_user_id) query.set('owner_user_id', filters.owner_user_id)
              if (filters.bank_account_id) query.set('bank_account_id', filters.bank_account_id)
              if (filters.party_id) query.set('party_id', filters.party_id)
              if (filters.merchant_id) query.set('merchant_id', filters.merchant_id)
              if (filters.agent_user_id) query.set('agent_user_id', filters.agent_user_id)
              if (filters.event_type) query.set('event_type', filters.event_type)
              if (filters.direction) query.set('direction', filters.direction)
              if (filters.show_deleted_unclaimed) query.set('show_deleted_unclaimed', 'true')
              void downloadExport(`/api/v1/ledger/export?${query}`, accessToken, 'ledger.csv')
            }}
          />
        }
      >
        {!isMerchant ? (
          <>
            <FormField label="Account">
              <Select
                value={isWide ? filters.account_kind : 'BANKER'}
                disabled={!isWide}
                onChange={(event) =>
                  void setFilters({
                    account_kind: event.target.value,
                    owner_user_id: '',
                    bank_account_id: '',
                    party_id: '',
                    merchant_id: '',
                    agent_user_id: '',
                    page: 1,
                  })
                }
                aria-label="Account kind"
              >
                {canPickMyAccount ? <option value="MY_ACCOUNT">My Account</option> : null}
                <option value="BANKER">{bankerLabel()}</option>
                {isWide ? (
                  <>
                    <option value="PARTY">Party</option>
                    <option value="EXCHANGE">Exchange Master</option>
                    <option value="AGENT">Agent</option>
                  </>
                ) : null}
              </Select>
            </FormField>
            {isWide && filters.account_kind === 'BANKER' ? (
              <FormField label={bankerLabel()}>
                <Select value={filters.owner_user_id} onChange={(event) => void setFilters({ owner_user_id: event.target.value, bank_account_id: '', page: 1 })} aria-label={bankerLabel()}>
                  <option value="">Pick a {bankerLabel()}</option>
                  {admins.map((row) => (
                    <option key={row.id} value={row.id}>{row.display_name} ({row.username})</option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            {isWide && filters.account_kind === 'PARTY' ? (
              <FormField label="Party">
                <Select value={filters.party_id} onChange={(event) => void setFilters({ party_id: event.target.value, page: 1 })} aria-label="Party">
                  <option value="">Pick a Party</option>
                  {parties.map((row) => (
                    <option key={row.id} value={row.id}>{row.display_name} ({row.party_code})</option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            {isWide && filters.account_kind === 'EXCHANGE' ? (
              <FormField label="Exchange Master">
                <Select value={filters.merchant_id} onChange={(event) => void setFilters({ merchant_id: event.target.value, page: 1 })} aria-label="Exchange Master">
                  <option value="">Pick an Exchange Master</option>
                  {exchanges.map((row) => (
                    <option key={row.id} value={row.id}>{row.legal_name} ({row.merchant_code})</option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            {isWide && filters.account_kind === 'AGENT' ? (
              <FormField label="Agent">
                <Select value={filters.agent_user_id} onChange={(event) => void setFilters({ agent_user_id: event.target.value, page: 1 })} aria-label="Agent">
                  <option value="">Pick an Agent</option>
                  {agents.map((row) => (
                    <option key={row.id} value={row.id}>{row.display_name ?? row.username} ({row.username})</option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            {!isWide || filters.account_kind === 'BANKER' ? (
              <FormField label="Bank">
                <Select value={filters.bank_account_id} onChange={(event) => void setFilters({ bank_account_id: event.target.value, owner_user_id: '', page: 1 })} aria-label="Bank">
                  <option value="">All banks</option>
                  {banks.map((row) => (
                    <option key={row.id} value={row.id}>{row.label}</option>
                  ))}
                </Select>
              </FormField>
            ) : null}
          </>
        ) : null}
        <FormField label="From Date">
          <Input type="date" value={filters.date_from} onChange={(event) => void setFilters({ date_from: event.target.value })} aria-label="Start Date" />
        </FormField>
        <FormField label="To Date">
          <Input type="date" value={filters.date_to} onChange={(event) => void setFilters({ date_to: event.target.value })} aria-label="End Date" />
        </FormField>
        <FormField label="Search">
          <Input placeholder="Gateway Ref. No" value={filters.q} onChange={(event) => void setFilters({ q: event.target.value })} aria-label="Search" />
        </FormField>
        {!isMerchant ? (
          <>
            <FormField label="Event type">
              <Select value={filters.event_type} onChange={(event) => void setFilters({ event_type: event.target.value })} aria-label="Event type">
                <option value="">All</option>
                {LEDGER_EVENT_TYPES.filter((value) => value !== 'OPENING').map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Direction">
              <Select value={filters.direction} onChange={(event) => void setFilters({ direction: event.target.value })} aria-label="Direction">
                <option value="">All</option>
                {LEDGER_DIRECTIONS.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Show deleted unclaimed">
              <div className="flex h-10 items-center px-1">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-qp-border text-qp-primary focus:ring-[var(--qp-primary-ring)]"
                  checked={filters.show_deleted_unclaimed}
                  onChange={(event) => void setFilters({ show_deleted_unclaimed: event.target.checked, page: 1 })}
                  aria-label="Show deleted unclaimed"
                />
              </div>
            </FormField>
          </>
        ) : null}
      </FilterBar>
      {adjustOpen ? (
        <div className="mb-qp-gap">
          <FormShell submitLabel="Create" onCancel={() => setAdjustOpen(false)} onSubmit={() => void handleCreate()}>
            <FormSection title="Adjust Ledger Balance" description="Manually insert an entry into the ledger.">
              <FormGrid>
                <FormField label="Direction" required>
                  <Select value={direction} onChange={(event) => setDirection(event.target.value as 'CREDIT' | 'DEBIT')}>
                    <option value="CREDIT">CREDIT</option>
                    <option value="DEBIT">DEBIT</option>
                  </Select>
                </FormField>
                <FormField label="Reason" required>
                  <Input value={reason} onChange={(event) => setReason(event.target.value)} />
                </FormField>
                <FormField label="Amount">
                  <MoneyInput id="amount" valueMinor={amountMinor} onChangeMinor={setAmountMinor} />
                </FormField>
              </FormGrid>
            </FormSection>
          </FormShell>
        </div>
      ) : null}
      {pending ? (
        <ConfirmDialog
          title="Approve Adjustment?"
          subtitle={`This will post a ${pending.direction} of ₹${pending.amount_minor / 100} for reason "${pending.reason}".`}
          confirmLabel="Approve"
          variant="primary"
          loading={submitting}
          onConfirm={() => void handleApprove()}
          onCancel={() => setPending(null)}
        />
      ) : null}
      <div className="mb-qp-gap">
        <ErrorAlert message={error} />
      </div>
      {loading ? <TableSkeleton /> : null}
      <DataTable
        columns={[
          { key: 'when', heading: 'DATE & TIME' },
          { key: 'credit', heading: 'CREDIT' },
          { key: 'debit', heading: 'DEBIT' },
          { key: 'balance', heading: 'BALANCE' },
          { key: 'remark', heading: 'REMARK' },
          { key: 'ref', heading: 'Gateway Ref. No' },
          { key: 'utr', heading: 'UTR' },
          ...(canCheck && !isMerchant ? [{ key: 'check', heading: 'CHECK' }] : []),
        ]}
        rows={(statement?.lines ?? []).map((row, index) => ({
          _rowKey: row.id || `row-${index}`,
          check:
            row.id && row.checked !== undefined ? (
              <Checkbox
                aria-label="Cross-verified"
                checked={row.checked}
                disabled={checkBusy.has(row.id)}
                onChange={(event) => void toggleCheck(row.id as string, event.target.checked)}
              />
            ) : null,
          when: formatDateTimeIst(row.created_at),
          credit: <MoneyDisplay amountMinor={row.credit_minor} />,
          debit: <MoneyDisplay amountMinor={row.debit_minor} />,
          balance: <MoneyDisplay amountMinor={row.balance_after_minor} />,
          remark: row.remark ?? '—',
          ref: row.reference ?? '—',
          utr: row.utr ?? '—',
        }))}
        empty={<EmptyState message="No ledger entries" />}
        pagination={statement?.pagination}
        onPage={(page) => void setFilters({ page })}
        onPageSize={(size) => void setFilters({ page_size: size, page: 1 })}
      />

    </AppShell>
  )
}
