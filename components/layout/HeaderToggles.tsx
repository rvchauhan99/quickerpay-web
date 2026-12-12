'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ApiClientError, apiRequest } from '@/lib/api'
import { merchantLabel, roleLabel } from '@/lib/labels'
import { useSession } from '@/lib/session'
import { canSeeCapacity } from '@/lib/useNavQueueCounts'

/* ─── Toggle chip: pill-style with coloured dot indicator ─────────────────── */
function ToggleChip({
  label,
  shortLabel,
  active,
  onClick,
}: {
  label: string
  /** Shown below md so the page title keeps its room on phones. */
  shortLabel?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs md:gap-2 md:px-3.5 font-semibold transition-colors duration-150"
      style={{
        borderColor: active ? 'var(--qp-success-border)' : 'var(--qp-border)',
        backgroundColor: active ? 'var(--qp-success-bg)' : 'var(--qp-th-bg)',
        color: active ? 'var(--qp-success)' : 'var(--qp-text-secondary)',
      }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: active ? 'var(--qp-success)' : 'var(--qp-border-dark)' }}
        aria-hidden="true"
      />
      <span className="hidden md:inline">{label}:</span>
      <span className="md:hidden">{shortLabel ?? label}</span>
      <span className="font-semibold">{active ? 'ON' : 'OFF'}</span>
    </button>
  )
}

/**
 * Read-only capacity chip — same density as ToggleChip, no click handler.
 * Short label from xl, full label from 1400px; narrower screens use the side menu footer.
 */
function CapacityChip({ label, shortLabel, value }: { label: string; shortLabel: string; value: number | null }) {
  const display = value === null ? '…' : String(value)
  return (
    <span
      className="hidden h-9 items-center gap-2 whitespace-nowrap rounded-full border border-qp-border bg-[var(--qp-th-bg)] px-3.5 text-xs font-semibold text-qp-ink-2 xl:flex"
      title={`${label}: ${display}`}
    >
      <span className="h-2 w-2 rounded-full bg-qp-primary" aria-hidden="true" />
      <span className="hidden min-[1400px]:inline">{label}:</span>
      <span className="min-[1400px]:hidden">{shortLabel}:</span>
      <span className="font-bold text-qp-ink">{display}</span>
    </span>
  )
}

/* ─── User avatar with initials ───────────────────────────────────────────── */
function UserAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <div
      className="flex h-7 w-7 items-center justify-center rounded-full bg-qp-primary text-[11px] font-bold text-white"
      aria-hidden="true"
    >
      {initials}
    </div>
  )
}

/* ─── HeaderToggles ───────────────────────────────────────────────────────── */
export function HeaderToggles({
  onlineBankers = null,
  activePaymentMethods = null,
}: {
  onlineBankers?: number | null
  activePaymentMethods?: number | null
} = {}) {
  const { user, accessToken, logout, refreshUser } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [offlineConfirmOpen, setOfflineConfirmOpen] = useState(false)
  const [onlineSubmitting, setOnlineSubmitting] = useState(false)
  const [autoAcceptConfirm, setAutoAcceptConfirm] = useState<'on' | 'off' | null>(null)
  const [autoAcceptSubmitting, setAutoAcceptSubmitting] = useState(false)

  if (!user) return null

  const showCapacity = canSeeCapacity(user.role)
  const showAutoAccept = user.role === 'SUPER_ADMIN' || user.role === 'BANKER'
  const showOnline = user.role === 'SUPER_ADMIN' || user.role === 'BANKER' || user.role === 'OPERATOR'

  const handleAutoAccept = () => {
    if (!accessToken) return
    setAutoAcceptConfirm(user.auto_accept_enabled ? 'off' : 'on')
  }

  const patchAutoAccept = async (enabled: boolean) => {
    if (!accessToken) return
    setAutoAcceptSubmitting(true)
    setError(null)
    try {
      await apiRequest('/api/v1/users/me/auto-accept', {
        method: 'PATCH',
        token: accessToken,
        body: { auto_accept_enabled: enabled },
      })
      await refreshUser()
      setAutoAcceptConfirm(null)
    } catch {
      setError('Auto Accept could not be updated')
    } finally {
      setAutoAcceptSubmitting(false)
    }
  }

  const handleOnline = async () => {
    if (!accessToken) return
    if (user.operational_state === 'ONLINE') {
      setOfflineConfirmOpen(true)
      return
    }
    await patchOperationalState('ONLINE')
  }

  const patchOperationalState = async (next: 'ONLINE' | 'OFFLINE') => {
    if (!accessToken) return
    setOnlineSubmitting(true)
    setError(null)
    try {
      await apiRequest('/api/v1/users/me/operational-state', {
        method: 'PATCH',
        token: accessToken,
        body: { operational_state: next },
      })
      await refreshUser()
      setOfflineConfirmOpen(false)
      if (next === 'OFFLINE') {
        toast.success(`You are offline. Your banks and ${merchantLabel()} links are disabled.`)
      }
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.displayMessage()
          : 'Online status could not be updated',
      )
    } finally {
      setOnlineSubmitting(false)
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {error ? (
        <span className="rounded-full bg-qp-danger-bg px-3 py-1.5 text-xs font-semibold text-qp-danger">
          {error}
        </span>
      ) : null}

      {offlineConfirmOpen ? (
        <ConfirmDialog
          title="Go offline?"
          subtitle={`All ACTIVE banks you own will be disabled, including their UPIs and every ${merchantLabel()} link. Linked Supago banks will sync to inactive. Other Admins' banks are not affected. Going Online again will not re-enable them — turn banks (and ${merchantLabel({ plural: true })}) back on from Bank Details.`}
          confirmLabel="Go offline"
          loading={onlineSubmitting}
          onCancel={() => setOfflineConfirmOpen(false)}
          onConfirm={() => void patchOperationalState('OFFLINE')}
        />
      ) : null}

      {autoAcceptConfirm === 'on' ? (
        <ConfirmDialog
          title="Turn on Auto Accept?"
          subtitle="Matching pay-ins may auto-accept when every condition is met: this master switch ON, per-UPI auto-accept ON, UPI and bank ACTIVE, an assigned Operator ONLINE, within limits, no duplicate UTR, and tenant active. If any condition fails, the pay-in stays UNDER_REVIEW for manual action."
          confirmLabel="Turn on"
          variant="primary"
          loading={autoAcceptSubmitting}
          onCancel={() => setAutoAcceptConfirm(null)}
          onConfirm={() => void patchAutoAccept(true)}
        />
      ) : null}

      {autoAcceptConfirm === 'off' ? (
        <ConfirmDialog
          title="Turn off Auto Accept?"
          subtitle="This master switch turns off auto-accept on all your UPIs, even if a UPI still has auto-accept enabled. New matching pay-ins go to UNDER_REVIEW until you accept manually. Bank and UPI status are not changed."
          confirmLabel="Turn off"
          loading={autoAcceptSubmitting}
          onCancel={() => setAutoAcceptConfirm(null)}
          onConfirm={() => void patchAutoAccept(false)}
        />
      ) : null}

      {/* Capacity (staff only) — left of Auto Accept / Online; … until first poll */}
      {showCapacity ? <CapacityChip label="Online Bankers" shortLabel="Bankers" value={onlineBankers} /> : null}
      {showCapacity ? <CapacityChip label="Payment methods" shortLabel="Methods" value={activePaymentMethods} /> : null}

      {/* Status toggles */}
      {showAutoAccept ? (
        <ToggleChip
          label="Auto Accept"
          shortLabel="Auto"
          active={user.auto_accept_enabled}
          onClick={() => handleAutoAccept()}
        />
      ) : null}
      {showOnline ? (
        <ToggleChip
          label="Online"
          active={user.operational_state === 'ONLINE'}
          onClick={() => void handleOnline()}
        />
      ) : null}

      {/* User info */}
      <a
        href="/profile"
        className="flex h-10 items-center gap-2.5 rounded-full border border-qp-border bg-[var(--qp-th-bg)] py-1 pl-1.5 pr-1.5 transition-colors hover:bg-qp-muted sm:pr-4"
        title={roleLabel(user.role)}
      >
        <UserAvatar name={user.display_name} />
        <span className="hidden max-w-[10rem] truncate text-xs font-bold uppercase tracking-[0.02em] text-qp-ink-2 sm:inline">
          {user.display_name}
        </span>
      </a>

      {/* Logout */}
      <button
        type="button"
        onClick={() => void logout()}
        className="qp-logout-btn flex h-9 w-9 items-center justify-center rounded-full text-qp-subtle transition-colors"
        aria-label="Logout"
        title="Logout"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
          <polyline points="16 17 21 12 16 7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
      </button>
    </div>
  )
}

