/**
 * Merchants contract, docs/04_API_CONTRACT.md section 8.3.
 * Rates are integer basis points named `_bp`.
 */

import type { MenuGrant } from './auth'
import type { MerchantStatus, RateKind } from './domain'

export type BankBankerMode = 'ALL' | 'SELECTED'
/** @deprecated Use BankBankerMode */
export type BankAdminMode = BankBankerMode
/** Withdrawal routing mode — mirrors Deposit Managed By at Banker level. */
export type PayoutBankerMode = 'ALL' | 'SELECTED'

export interface MerchantRate {
  rate_kind: RateKind
  rate_bp: number
  basis: string
  effective_from: string
}

export interface MerchantListItem {
  id: string
  merchant_code: string
  legal_name: string
  display_name: string
  status: MerchantStatus
  created_at: string
}

export interface MerchantDetail extends MerchantListItem {
  contact_email: string | null
  contact_mobile: string | null
  rates: MerchantRate[]
  /**
   * NULL = panel withdraws land in Super Admin unassigned queue.
   * Set = poll auto-assigns to this ACTIVE Banker (fallback to unassigned if invalid).
   */
  default_payout_banker_user_id: string | null
  default_payout_banker_username: string | null
  /** Who may take / be routed withdrawals. */
  payout_banker_mode: PayoutBankerMode
  /** Populated when payout_banker_mode is SELECTED; empty when ALL. */
  payout_banker_user_ids: string[]
  /** Who may sync/enable banks on this Exchange Master's panel. */
  bank_banker_mode: BankBankerMode
  /** Populated when bank_banker_mode is SELECTED; empty when ALL. */
  bank_banker_user_ids: string[]
  /**
   * Permanent panel lock after first connect. Credential clear does not reset to NONE.
   * Cross-panel switch is rejected by the API.
   */
  integration_type: 'NONE' | 'SUPAGO' | 'CRICI' | 'API'
  /** Exchange Master portal login (`users.role = MERCHANT`), if enabled. */
  portal_user_id: string | null
  portal_username: string | null
  portal_user_status: 'ACTIVE' | 'DISABLED' | 'SUSPENDED' | null
  /** Upper-line Agent introducer (at most one per Exchange). */
  agent_user_id: string | null
  agent_username: string | null
  /** Open agent brokerage rates for this Exchange (empty when no Agent). */
  agent_rates: MerchantRate[]
}

/** One portal login of an Exchange Master: the Owner, or a Staff login the Owner manages. */
export interface MerchantUserItem {
  id: string
  username: string
  display_name: string
  is_owner: boolean
  status: 'ACTIVE' | 'DISABLED' | 'SUSPENDED'
  menus: MenuGrant[]
  last_login_at: string | null
  created_at: string
}

/** Result of creating a Staff login or resetting its password: the temporary password, shown once. */
export interface MerchantUserPasswordResult {
  user: MerchantUserItem
  temporary_password: string
  require_password_change: true
}

export interface MerchantPortalEnableResult {
  user_id: string
  username: string
  temporary_password: string
  require_password_change: true
}

/** A Banker as the Routing screen shows it. */
export interface RoutingBankerRef {
  id: string
  username: string
  display_name: string
}

/**
 * Routing screen row (`GET /routing/merchants`): only the deposit and
 * withdrawal routing of one Exchange Master, nothing else from it.
 */
export interface MerchantRoutingItem {
  id: string
  merchant_code: string
  display_name: string
  status: MerchantStatus
  /** Deposit Managed By. */
  bank_banker_mode: BankBankerMode
  /** Empty when bank_banker_mode is ALL. */
  bank_bankers: RoutingBankerRef[]
  /** Withdrawal routing. */
  payout_banker_mode: PayoutBankerMode
  /** Empty when payout_banker_mode is ALL. */
  payout_bankers: RoutingBankerRef[]
  /** NULL = withdrawals land in the Super Admin queue. */
  default_payout_banker: RoutingBankerRef | null
}
