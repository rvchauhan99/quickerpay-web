/**
 * Dashboard summary, docs/04_API_CONTRACT.md section 8.9 and docs/03 section 4.1–4.3.
 * Money is integer paise named `_minor`.
 */

export interface DashboardCard {
  amount_minor: number
  count: number
  margin_minor?: number
}

export interface DashboardBankerRow {
  banker_user_id: string
  banker_username: string
  payin_minor: number
  payout_minor: number
  commission_minor: number
  margin_minor: number
}

export interface DashboardKindCommission {
  rate_kind: 'PAYIN' | 'PAYOUT'
  banker_commission_minor: number
  margin_minor?: number
}

/** What `my_account_minor` represents for the logged-in actor. Date filters never apply. */
export type DashboardMyAccountKind =
  | 'COMMISSION_PROFIT'
  | 'BANKER_BALANCE'
  | 'EXCHANGE_POSITION'
  /** Super Admin / Admin / Auditor: derived platform My Account (commission net + Hawala − seed). */
  | 'MY_ACCOUNT'

export interface DashboardSummary {
  payin: DashboardCard
  payout: DashboardCard
  commission: DashboardCard
  /** @deprecated Prefer hawala — same card, legacy name */
  inter_transfer?: DashboardCard
  hawala: DashboardCard
  refunded_minor: number
  /**
   * Role-perspective My Account. Date filters do not apply.
   * - SUPER_ADMIN / ADMIN / AUDITOR: derived `MY_ACCOUNT` = (SA cash book − 0002 seed) + commission net margin
   * - BANKER / OPERATOR: live `BANKER_BALANCE` (supervisor Banker for Operator)
   * - MERCHANT: General Exchange signed position for `actor.merchant_id`
   * Null when the caller has no My Account figure (e.g. Agent).
   * `COMMISSION_PROFIT` is retained on the union for older clients only; the API no longer emits it.
   */
  my_account_minor: number | null
  /** Present when `my_account_minor` is not null. */
  my_account_kind: DashboardMyAccountKind | null
  /**
   * Holder for My Account drill: Banker self, Operator supervisor, or tenant Super Admin.
   * Dashboard drill for `MY_ACCOUNT` → `/ledger?account_kind=MY_ACCOUNT&owner_user_id=<sa>`.
   */
  my_account_owner_user_id: string | null
  banker_wise: DashboardBankerRow[]
  pending_approvals: number
  failed_transactions: number
  unmatched_utrs: number
  /** Count of UNCLAIMED utr_entries in scope. */
  unclaimed_utrs: number
  /** Sum of amount_minor for UNCLAIMED utr_entries in scope. */
  unclaimed_amount_minor: number
  operators_online: number
  pending_utrs: number
  assigned_queue_depth: number
  processed_today: number
  commission_by_kind: DashboardKindCommission[]
  /** Exchange Master portal cards. Present only for MERCHANT logins; null otherwise. */
  merchant?: DashboardMerchantCards | null
}

/**
 * Exchange Master dashboard. Date range applies to every card except `fin_balance_minor`
 * (live) and `day_closing_minor` (balance as of the End Date's end; live when no End Date).
 */
export interface DashboardMerchantCards {
  /** COMPLETED pay-ins (by completion time). */
  payin_minor: number
  /** COMPLETED pay-outs (by completion time). */
  payout_minor: number
  /** REJECTED pay-outs (by request time). No charges are taken on rejection. */
  payout_rejected: DashboardCard
  /** Refunded pay-ins (by request time). */
  refund: DashboardCard
  /** Merchant commission on pay-ins. */
  payin_charges_minor: number
  /** Merchant commission on pay-outs. */
  payout_charges_minor: number
  /** payout_minor + payout_charges_minor. */
  net_payout_minor: number
  /** Deposit minus Withdrawal: payin_minor − payout_minor. */
  dmw_minor: number
  /** Exchange position at the end of the End Date (same formula as fin_balance_minor). */
  day_closing_minor: number
  /** Live Exchange position (same as my_account_minor for MERCHANT). */
  fin_balance_minor: number
}

/** Chart bucket size for `GET /dashboard/insights`. One-day ranges use HOUR. */
export type DashboardGranularity = 'HOUR' | 'DAY'

/** One trend bucket. `bucket` is IST: `YYYY-MM-DD` (DAY) or `YYYY-MM-DDTHH:00` (HOUR). COMPLETED only. */
export interface DashboardTrendPoint {
  bucket: string
  payin_minor: number
  payin_count: number
  payout_minor: number
  payout_count: number
}

export interface DashboardStatusSlice {
  status: string
  count: number
  amount_minor: number
}

/** COMPLETED volume per Exchange Master. Empty for roles that cannot see merchants. */
export interface DashboardMerchantRow {
  merchant_id: string
  merchant_code: string
  merchant_name: string
  payin_minor: number
  payin_count: number
  payout_minor: number
  payout_count: number
}

/** `GET /dashboard/insights` — chart data, same filters and visibility as `/dashboard/summary`. */
export interface DashboardInsights {
  granularity: DashboardGranularity
  timezone: string
  trend: DashboardTrendPoint[]
  payin_status: DashboardStatusSlice[]
  payout_status: DashboardStatusSlice[]
  by_merchant: DashboardMerchantRow[]
}
