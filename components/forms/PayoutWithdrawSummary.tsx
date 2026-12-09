'use client'

import type { PayoutListItem } from '@quickerpay/shared-types'
import { CopyButton } from '@/components/ui/CopyButton'
import { StatusBadge } from '@/components/ui/FilterBar'
import {
  copyPayoutBankDetails,
  payoutAccountNumber,
  payoutBeneficiaryUpi,
  payoutIsUpiPayee,
} from '@/components/forms/PayoutBankDetailsCell'
import { MoneyDisplay } from '@/lib/money'
import { formatDateTimeIst } from '@/lib/datetime'
import { merchantLabel } from '@/lib/labels'
import { canSeeMerchants, canSeeOwnPanelUsernames } from '@/lib/merchant-visibility'
import { useSession } from '@/lib/session'

function SummaryItem({
  label,
  children,
  copyValue,
}: {
  label: string
  children: React.ReactNode
  copyValue?: string | null
}) {
  return (
    <div className="min-w-0">
      <p
        className="text-[10px] font-semibold uppercase tracking-wider"
        style={{ color: 'var(--qp-text-muted)' }}
      >
        {label}
      </p>
      <div className="mt-0.5 flex items-center gap-1.5">
        <div className="min-w-0 flex-1 truncate text-sm" style={{ color: 'var(--qp-text-primary)' }}>
          {children}
        </div>
        {copyValue !== undefined ? <CopyButton value={copyValue} label={`Copy ${label}`} /> : null}
      </div>
    </div>
  )
}

/* ─── PayoutWithdrawSummary ──────────────────────────────────────────────────
   Read-only row snapshot for Accept / Reject dialogs so the operator can
   confirm they have the correct withdrawal before acting.
──────────────────────────────────────────────────────────────────────────── */
export function PayoutWithdrawSummary({
  row,
  className,
}: {
  row: PayoutListItem
  className?: string
}) {
  const { user } = useSession()
  const showPanelIdentity = canSeeOwnPanelUsernames(user?.role)
  const showMerchantCatalog = canSeeMerchants(user?.role)
  const beneficiary = row.beneficiary_name?.trim() || '—'
  const upi = payoutBeneficiaryUpi(row)
  const upiPayee = payoutIsUpiPayee(row)
  const account = payoutAccountNumber(row) || '—'
  const ifsc = row.beneficiary_ifsc?.trim() || '—'
  const bank = row.beneficiary_bank_name?.trim() || '—'
  const merchant = row.merchant_display_name?.trim() || '—'

  return (
    <div
      className={['rounded-xl border p-3', className ?? 'mb-4'].filter(Boolean).join(' ')}
      style={{
        borderColor: 'var(--qp-border)',
        backgroundColor: 'var(--qp-primary-light)',
        boxShadow: 'var(--qp-shadow-sm)',
      }}
      aria-label="Withdrawal details"
    >
      <p
        className="mb-2 text-[11px] font-bold uppercase tracking-widest"
        style={{ color: 'var(--qp-primary-dark)' }}
      >
        Withdrawal details
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        <SummaryItem label="Created">{formatDateTimeIst(row.created_at)}</SummaryItem>
        {showPanelIdentity ? (
          <SummaryItem label="Username">{row.supago_username?.trim() || '—'}</SummaryItem>
        ) : null}
        {showMerchantCatalog ? (
          <SummaryItem label={merchantLabel()}>{merchant}</SummaryItem>
        ) : null}
        <SummaryItem label="Amount">
          <span className="font-semibold">
            <MoneyDisplay amountMinor={row.amount_minor} />
          </span>
        </SummaryItem>
        <SummaryItem label="Status">
          <StatusBadge status={row.status} />
        </SummaryItem>
        <SummaryItem label="Beneficiary" copyValue={beneficiary}>
          {beneficiary}
        </SummaryItem>
        {upi ? (
          <SummaryItem label="UPI" copyValue={upi}>
            {upi}
          </SummaryItem>
        ) : null}
        {!upiPayee ? (
          <SummaryItem label="Account" copyValue={account}>
            {account}
          </SummaryItem>
        ) : null}
        {!upiPayee ? (
          <SummaryItem label="IFSC" copyValue={ifsc}>
            {ifsc}
          </SummaryItem>
        ) : null}
        {!upiPayee ? (
          <SummaryItem label="Bank" copyValue={bank}>
            {bank}
          </SummaryItem>
        ) : null}
        <SummaryItem label="Order id">{row.merchant_order_id?.trim() || '—'}</SummaryItem>
        <SummaryItem label="Gateway ref">{row.reference?.trim() || '—'}</SummaryItem>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => void copyPayoutBankDetails(row)}
          className="inline-flex h-8 items-center rounded-lg border px-3 text-xs font-medium"
          style={{
            borderColor: 'var(--qp-border)',
            color: 'var(--qp-text-secondary)',
            backgroundColor: 'var(--qp-card)',
          }}
          aria-label="Copy all bank details"
        >
          Copy all bank details
        </button>
      </div>
    </div>
  )
}
