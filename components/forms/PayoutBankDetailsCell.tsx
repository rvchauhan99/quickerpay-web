'use client'

import type { PayoutListItem } from '@quickerpay/shared-types'
import { toast } from 'sonner'
import { CopyButton } from '@/components/ui/CopyButton'
import { copyText } from '@/lib/copy'

/** Full payee account for display/copy. */
export function payoutAccountNumber(row: PayoutListItem): string {
  const full = row.beneficiary_account?.trim()
  if (full) return full
  return row.beneficiary_account_masked?.trim() || ''
}

export function payoutBeneficiaryUpi(row: PayoutListItem): string {
  return row.beneficiary_upi?.trim() || ''
}

function isPlaceholder(value: string | null | undefined): boolean {
  const trimmed = (value ?? '').trim()
  return !trimmed || trimmed === '—' || trimmed.toUpperCase() === 'UNKNOWN'
}

/** True when payee is UPI-first (hide UNKNOWN bank placeholders). */
export function payoutIsUpiPayee(row: PayoutListItem): boolean {
  const upi = payoutBeneficiaryUpi(row)
  if (!upi) return false
  const account = payoutAccountNumber(row)
  return isPlaceholder(account) || account.toLowerCase() === upi.toLowerCase()
}

export function buildPayoutBankDetailsBlock(row: PayoutListItem): string {
  const upi = payoutBeneficiaryUpi(row)
  const account = payoutAccountNumber(row)
  const hideBankPlaceholders = payoutIsUpiPayee(row)

  const lines = [
    ['Beneficiary', row.beneficiary_name],
    ['UPI', upi || null],
    [
      'Account',
      hideBankPlaceholders || isPlaceholder(account) ? null : account,
    ],
    [
      'IFSC',
      hideBankPlaceholders || isPlaceholder(row.beneficiary_ifsc) ? null : row.beneficiary_ifsc,
    ],
    [
      'Bank',
      hideBankPlaceholders || isPlaceholder(row.beneficiary_bank_name)
        ? null
        : row.beneficiary_bank_name,
    ],
  ]
    .map(([key, value]) => {
      const trimmed = (value ?? '').trim()
      if (!trimmed || trimmed === '—') return null
      return `${key}: ${trimmed}`
    })
    .filter((line): line is string => Boolean(line))
  return lines.join('\n')
}

function DetailLine({ label, value }: { label: string; value: string }) {
  if (!value || value === '—' || isPlaceholder(value)) return null
  return (
    <div className="flex min-w-0 gap-1.5 text-[11px] leading-snug">
      <span className="w-8 shrink-0 font-semibold" style={{ color: 'var(--qp-text-muted)' }}>
        {label}
      </span>
      <span className="min-w-0 font-medium [overflow-wrap:anywhere]" style={{ color: 'var(--qp-text-primary)' }}>
        {value}
      </span>
    </div>
  )
}

/* ─── PayoutBankDetailsCell ──────────────────────────────────────────────────
   List-column bank block: all payee fields visible + one Copy all control.
   `w-max` keeps the column at its content width, so a crowded table scrolls
   instead of splitting account numbers and IFSC codes; only past the cap do
   long values wrap.
──────────────────────────────────────────────────────────────────────────── */
export function PayoutBankDetailsCell({ row }: { row: PayoutListItem }) {
  const name = row.beneficiary_name?.trim() || '—'
  const upi = payoutBeneficiaryUpi(row)
  const account = payoutAccountNumber(row)
  const ifsc = row.beneficiary_ifsc?.trim() || ''
  const bank = row.beneficiary_bank_name?.trim() || ''
  const upiPayee = payoutIsUpiPayee(row)
  const block = buildPayoutBankDetailsBlock(row)

  return (
    <div className="flex w-max min-w-full max-w-[232px] items-start gap-2 py-0.5 text-left">
      <div className="min-w-0 flex-1 space-y-0.5">
        <DetailLine label="Name" value={name} />
        {upi ? <DetailLine label="UPI" value={upi} /> : null}
        {!upiPayee ? <DetailLine label="A/C" value={account} /> : null}
        {!upiPayee ? <DetailLine label="IFSC" value={ifsc} /> : null}
        {!upiPayee ? <DetailLine label="Bank" value={bank} /> : null}
      </div>
      <CopyButton value={block} label="Copy all bank details" className="mt-0.5" />
    </div>
  )
}

export async function copyPayoutBankDetails(row: PayoutListItem): Promise<boolean> {
  const ok = await copyText(buildPayoutBankDetailsBlock(row))
  if (!ok) {
    toast.error('Nothing to copy')
    return false
  }
  toast.success('Copied')
  return true
}
