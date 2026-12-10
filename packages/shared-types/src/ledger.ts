/**
 * Ledger read and posting contract, docs/04_API_CONTRACT.md section 8.9.
 * Money is integer paise named `_minor`.
 */

import type { LedgerDirection } from './domain'
import type { Pagination } from './envelope'

export const LEDGER_EVENT_TYPES = [
  'PAYIN',
  'PAYOUT',
  'CHARGES',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'ADJUSTMENT',
  'REFUND',
  'OPENING',
  'AGENT_COMMISSION',
  'AGENT_COMMISSION_REVERSAL',
  'BANKER_AGENT_COMMISSION',
  'BANKER_AGENT_COMMISSION_REVERSAL',
  'AGENT_SETTLEMENT',
  'AGENT_SETTLEMENT_REVERSAL',
  /** Derived My Account only — from commission_ledger_entries, not operational CHARGES. */
  'SUPER_ADMIN_MARGIN',
  'SUPER_ADMIN_MARGIN_REVERSAL',
] as const
export type LedgerEventType = (typeof LEDGER_EVENT_TYPES)[number]

export interface LedgerLine {
  id: string | null
  created_at: string
  event_type: LedgerEventType
  direction: LedgerDirection | null
  credit_minor: number
  debit_minor: number
  balance_after_minor: number
  remark: string | null
  reference: string | null
  utr: string | null
  /**
   * Ledger screen CHECK (cross-verify) flag. Present only for Super Admin / Admin
   * on rows that can be ticked; absent for every other role and for the opening row.
   */
  checked?: boolean
}

/** Source table of a ticked statement row (ledger_row_checks.row_source). */
export const LEDGER_ROW_SOURCES = [
  'LEDGER_ENTRY',
  'COMMISSION_LEDGER_ENTRY',
  'COMMISSION_SNAPSHOT',
  'PAYOUT_REQUEST',
] as const
export type LedgerRowSource = (typeof LEDGER_ROW_SOURCES)[number]

/** PUT /ledger/checks body. */
export interface SetLedgerRowCheckRequest {
  row_id: string
  checked: boolean
}

export interface LedgerRowCheck {
  row_id: string
  row_source: LedgerRowSource
  checked: boolean
}

export interface LedgerStatement {
  ledger_account_id: string
  code: string
  owner_user_id: string | null
  owner_display_name: string | null
  opening_balance_minor: number
  lines: LedgerLine[]
  pagination: Pagination
}

export interface LedgerAdjustment {
  id: string
  reference: string
  owner_user_id: string
  amount_minor: number
  direction: LedgerDirection
  status: string
  reason: string
  created_by: string
  created_at: string
}

export interface PostingGroup {
  posting_group_id: string
  transaction_id: string | null
}
