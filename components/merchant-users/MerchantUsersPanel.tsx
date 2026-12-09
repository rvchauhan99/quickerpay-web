'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Ban, CircleCheck, KeyRound, Pencil } from 'lucide-react'
import type { MenuAction, MenuCode, MenuGrant, MerchantUserItem, MerchantUserPasswordResult } from '@quickerpay/shared-types'
import { MERCHANT_STAFF_MENUS, roleAllows } from '@quickerpay/shared-types'
import { FormField } from '@/components/forms/FormField'
import { FormGrid } from '@/components/forms/FormGrid'
import { FormShell } from '@/components/forms/FormShell'
import { Input } from '@/components/forms/Input'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { ResetTemporaryPasswordDialog } from '@/components/forms/ResetTemporaryPasswordDialog'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CopyButton } from '@/components/ui/CopyButton'
import { DataTable, EmptyState, StatusBadge, TableSkeleton } from '@/components/ui/FilterBar'
import { IconButton } from '@/components/ui/IconButton'
import { ErrorAlert, PrimaryButton } from '@/components/ui/PageHeader'
import { apiRequest, ApiClientError, formError } from '@/lib/api'

const MENU_LABELS: Partial<Record<MenuCode, string>> = {
  DASHBOARD: 'Dashboard',
  PAYIN: 'Pay-In',
  PAYOUT: 'Withdrawal',
  TRANSACTIONS: 'Transactions',
  LEDGER: 'Ledger',
  HAWALA: 'Inter Transfer',
}

const ACTION_LABELS: Array<{ action: MenuAction; label: string }> = [
  { action: 'can_view', label: 'View' },
  { action: 'can_create', label: 'Create' },
  { action: 'can_export', label: 'Export' },
]

type Grants = Partial<Record<MenuCode, Partial<Record<MenuAction, boolean>>>>

/** Staff may hold an action when the MERCHANT ceiling allows it and the Owner holds it. */
function allowedFor(owner: MerchantUserItem | undefined, menu: MenuCode, action: MenuAction): boolean {
  if (!roleAllows('MERCHANT', menu, action)) return false
  if (!owner) return true
  return Boolean(owner.menus.find((grant) => grant.menu_code === menu)?.[action])
}

function toGrants(menus: MenuGrant[]): Grants {
  const result: Grants = {}
  for (const grant of menus) {
    result[grant.menu_code] = {
      can_view: grant.can_view,
      can_create: grant.can_create,
      can_export: grant.can_export,
    }
  }
  return result
}

function toBody(grants: Grants) {
  return MERCHANT_STAFF_MENUS.filter((menu) => grants[menu]?.can_view).map((menu) => ({
    menu_code: menu,
    can_view: true,
    can_create: Boolean(grants[menu]?.can_create),
    can_edit: false,
    can_approve: false,
    can_export: Boolean(grants[menu]?.can_export),
  }))
}

function summary(menus: MenuGrant[]): string {
  const parts = menus
    .filter((grant) => grant.can_view && MENU_LABELS[grant.menu_code])
    .map((grant) => {
      const extra = [grant.can_create ? 'create' : null, grant.can_export ? 'export' : null].filter(Boolean)
      return extra.length > 0 ? `${MENU_LABELS[grant.menu_code]} (${extra.join(', ')})` : MENU_LABELS[grant.menu_code]
    })
  return parts.length > 0 ? parts.join(', ') : '—'
}

/**
 * Portal logins of one Exchange Master.
 * - Merchant portal (Owner): apiBase `/api/v1/merchant-portal/users`
 * - Staff console (Super Admin / Admin): apiBase `/api/v1/merchants/:id/users`
 * The Owner row is read-only here; it is managed by Portal access on the merchant.
 */
export function MerchantUsersPanel({ apiBase, accessToken }: { apiBase: string; accessToken: string }) {
  const [rows, setRows] = useState<MerchantUserItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<{ mode: 'create' } | { mode: 'edit'; user: MerchantUserItem } | null>(null)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [grants, setGrants] = useState<Grants>({})
  const [formErrorText, setFormErrorText] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [statusTarget, setStatusTarget] = useState<{ user: MerchantUserItem; next: 'ACTIVE' | 'DISABLED' } | null>(null)
  const [statusBusy, setStatusBusy] = useState(false)
  const [resetTarget, setResetTarget] = useState<MerchantUserItem | null>(null)
  const [oncePassword, setOncePassword] = useState<{ username: string; password: string } | null>(null)

  const owner = useMemo(() => rows.find((row) => row.is_owner), [rows])
  const ownerActive = owner?.status === 'ACTIVE'

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await apiRequest<MerchantUserItem[]>(apiBase, { token: accessToken }))
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not load users')
    } finally {
      setLoading(false)
    }
  }, [apiBase, accessToken])

  useEffect(() => {
    void load()
  }, [load])

  const openCreate = () => {
    setForm({ mode: 'create' })
    setUsername(owner ? `${owner.username}_` : '')
    setDisplayName('')
    setPassword('')
    setGrants({ DASHBOARD: { can_view: true } })
    setFormErrorText(null)
    setFieldErrors({})
  }

  const openEdit = (user: MerchantUserItem) => {
    setForm({ mode: 'edit', user })
    setDisplayName(user.display_name)
    setGrants(toGrants(user.menus))
    setFormErrorText(null)
    setFieldErrors({})
  }

  const toggle = (menu: MenuCode, action: MenuAction, on: boolean) => {
    setGrants((current) => {
      const next = { ...(current[menu] ?? {}), [action]: on }
      // View is the base: turning it off clears the rest; any other action needs View.
      if (action === 'can_view' && !on) return { ...current, [menu]: {} }
      if (action !== 'can_view' && on) next.can_view = true
      return { ...current, [menu]: next }
    })
  }

  const submit = async () => {
    if (!form || submitting) return
    const menus = toBody(grants)
    if (menus.length === 0) {
      setFormErrorText('Give at least one menu View access')
      return
    }
    setSubmitting(true)
    setFormErrorText(null)
    setFieldErrors({})
    try {
      if (form.mode === 'create') {
        const result = await apiRequest<MerchantUserPasswordResult>(apiBase, {
          method: 'POST',
          token: accessToken,
          body: { username: username.trim(), display_name: displayName.trim(), temporary_password: password, menus },
        })
        setOncePassword({ username: result.user.username, password: result.temporary_password })
        toast.success(`User ${result.user.username} created`)
      } else {
        await apiRequest<MerchantUserItem>(`${apiBase}/${form.user.id}`, {
          method: 'PATCH',
          token: accessToken,
          body: { display_name: displayName.trim(), menus },
        })
        toast.success('User updated')
      }
      setForm(null)
      await load()
    } catch (caught) {
      const mapped = formError(caught, 'Could not save user')
      setFormErrorText(mapped.banner)
      setFieldErrors(mapped.fields)
    } finally {
      setSubmitting(false)
    }
  }

  const confirmStatus = async () => {
    if (!statusTarget || statusBusy) return
    setStatusBusy(true)
    try {
      await apiRequest(`${apiBase}/${statusTarget.user.id}/status`, {
        method: 'POST',
        token: accessToken,
        body: { status: statusTarget.next },
      })
      toast.success(statusTarget.next === 'ACTIVE' ? 'User enabled' : 'User disabled')
      setStatusTarget(null)
      await load()
    } catch (caught) {
      toast.error(caught instanceof ApiClientError ? caught.displayMessage() : 'Could not change status')
    } finally {
      setStatusBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>
          The Owner login is managed from Portal access. Staff logins see only this Exchange Master&apos;s data, and only
          the menus you tick.
        </p>
        {ownerActive ? <PrimaryButton onClick={openCreate}>Add user</PrimaryButton> : null}
      </div>
      {!loading && !ownerActive ? (
        <ErrorAlert message="Enable Portal access for this Exchange Master before adding users." type="error" />
      ) : null}
      <ErrorAlert message={error} />

      {oncePassword ? (
        <div className="flex flex-wrap items-center gap-2 rounded border border-[var(--qp-warning-border)] bg-qp-warning-bg px-3 py-2 text-sm text-qp-warning">
          Temporary password for <strong>{oncePassword.username}</strong> (shown once):
          <strong className="font-mono">{oncePassword.password}</strong>
          <CopyButton
            value={oncePassword.password}
            label="Copy temporary password"
            successMessage="Copied temporary password"
          />
          <span>The user must change it at first login.</span>
          <button type="button" className="ml-auto text-xs underline" onClick={() => setOncePassword(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      {form ? (
        <FormShell
          title={form.mode === 'create' ? 'Add user' : `Edit ${form.user.username}`}
          onSubmit={() => void submit()}
          onCancel={() => setForm(null)}
          error={formErrorText}
          submitLabel={form.mode === 'create' ? 'Create user' : 'Save'}
          loading={submitting}
        >
          <FormGrid>
            {form.mode === 'create' ? (
              <FormField label="Username" required error={fieldErrors.username} hint="Letters, digits, dot, underscore, hyphen">
                <Input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" />
              </FormField>
            ) : null}
            <FormField label="Name" required error={fieldErrors.display_name}>
              <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="off" />
            </FormField>
            {form.mode === 'create' ? (
              <FormField
                label="Temporary password"
                required
                error={fieldErrors.temporary_password}
                hint="The user must change it at first login"
              >
                <PasswordInput value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
              </FormField>
            ) : null}
          </FormGrid>
          <div className="mt-3">
            <div className="mb-2 text-[13px] font-semibold text-qp-label-ink">Menu access</div>
            {fieldErrors.menus ? <div className="mb-1 text-xs text-qp-danger">{fieldErrors.menus}</div> : null}
            <div className="overflow-x-auto rounded-[15px] border border-qp-border bg-qp-card">
            <table className="qp-table">
              <thead>
                <tr>
                  <th>Menu</th>
                  {ACTION_LABELS.map((item) => (
                    <th key={item.action} className="text-center">
                      {item.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MERCHANT_STAFF_MENUS.map((menu) => (
                  <tr key={menu}>
                    <td>{MENU_LABELS[menu] ?? menu}</td>
                    {ACTION_LABELS.map(({ action }) => {
                      const allowed = allowedFor(owner, menu, action)
                      return (
                        <td key={action} className="text-center">
                          {allowed ? (
                            <input
                              type="checkbox"
                              aria-label={`${MENU_LABELS[menu] ?? menu} ${action.replace('can_', '')}`}
                              checked={Boolean(grants[menu]?.[action])}
                              onChange={(event) => toggle(menu, action, event.target.checked)}
                            />
                          ) : (
                            <span style={{ color: 'var(--qp-text-muted)' }}>—</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </FormShell>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          columns={[
            { key: 'username', heading: 'Username', nowrap: true },
            { key: 'name', heading: 'Name' },
            { key: 'type', heading: 'Type', nowrap: true },
            { key: 'status', heading: 'Status', nowrap: true },
            { key: 'menus', heading: 'Menus' },
            { key: 'lastLogin', heading: 'Last login', nowrap: true },
            { key: 'actions', heading: 'Action', align: 'right', nowrap: true },
          ]}
          rows={rows.map((row) => ({
            _rowKey: row.id,
            username: <span className="font-mono">{row.username}</span>,
            name: row.display_name,
            type: row.is_owner ? 'Owner' : 'Staff',
            status: <StatusBadge status={row.status} />,
            menus: row.is_owner ? 'All menus + Users' : summary(row.menus),
            lastLogin: row.last_login_at ? new Date(row.last_login_at).toLocaleString('en-IN') : '—',
            actions: row.is_owner ? (
              <span style={{ color: 'var(--qp-text-muted)' }}>—</span>
            ) : (
              <span className="inline-flex gap-1">
                <IconButton icon={<Pencil size={15} strokeWidth={1.75} />} tooltip="Edit" onClick={() => openEdit(row)} />
                <IconButton
                  icon={<KeyRound size={15} strokeWidth={1.75} />}
                  tooltip="Reset password"
                  onClick={() => setResetTarget(row)}
                />
                {row.status === 'ACTIVE' ? (
                  <IconButton
                    variant="danger"
                    icon={<Ban size={15} strokeWidth={1.75} />}
                    tooltip="Disable"
                    onClick={() => setStatusTarget({ user: row, next: 'DISABLED' })}
                  />
                ) : ownerActive ? (
                  <IconButton
                    variant="primary"
                    icon={<CircleCheck size={15} strokeWidth={1.75} />}
                    tooltip="Enable"
                    onClick={() => setStatusTarget({ user: row, next: 'ACTIVE' })}
                  />
                ) : null}
              </span>
            ),
          }))}
          empty={<EmptyState message="No portal users yet" />}
        />
      )}

      {statusTarget ? (
        <ConfirmDialog
          title={statusTarget.next === 'DISABLED' ? `Disable ${statusTarget.user.username}?` : `Enable ${statusTarget.user.username}?`}
          subtitle={
            statusTarget.next === 'DISABLED'
              ? 'The user is signed out now and cannot log in until enabled again.'
              : 'The user can log in again with their current password.'
          }
          confirmLabel={statusTarget.next === 'DISABLED' ? 'Disable' : 'Enable'}
          variant={statusTarget.next === 'DISABLED' ? 'danger' : 'primary'}
          loading={statusBusy}
          onConfirm={() => void confirmStatus()}
          onCancel={() => setStatusTarget(null)}
        />
      ) : null}

      {resetTarget ? (
        <ResetTemporaryPasswordDialog
          userId={resetTarget.id}
          accessToken={accessToken}
          endpoint={`${apiBase}/${resetTarget.id}/reset-password`}
          title={`Reset password for ${resetTarget.username}`}
          subtitle="The user is signed out and must set a new password at next login."
          onClose={() => setResetTarget(null)}
          onDone={async (temporaryPassword) => {
            setOncePassword({ username: resetTarget.username, password: temporaryPassword })
            toast.success('Password reset')
            await load()
          }}
        />
      ) : null}
    </div>
  )
}
