/**
 * The Users module contract, docs/04_API_CONTRACT.md section 8.2.
 *
 * Rates are integer basis points, never a percentage. Banker exposure limit is
 * integer paise (`exposure_limit_minor`): the Banker goes Offline at 75% exposure
 * (money held = negative side of their Banker Ledger balance).
 * Per-txn deposit/withdrawal floors and ceilings (`min_*` / `max_*_minor`) gate gateway allocation.
 */

import type { BankingScope, MenuGrant } from './auth'
import type { OperationalState, RateKind, UserRole, UserStatus } from './domain'

export interface BankerRate {
  rate_kind: RateKind
  rate_bp: number
  basis: string
  effective_from: string
}

/** @deprecated Use BankerRate */
export type AdminRate = BankerRate

/** A row in the user list, docs/03_MODULES_AND_SCREENS.md section 4.4. */
export interface UserListItem {
  id: string
  /** The per-tenant sequential number the list shows, never a foreign key. */
  display_seq: number | null
  username: string
  display_name: string
  role: UserRole
  supervisor_banker_id: string | null
  supervisor_username: string | null
  email: string | null
  mobile: string | null
  user_code: string | null
  /** Banker daily deposit ceiling in paise. Null for non-Banker roles. */
  exposure_limit_minor: number | null
  /** Banker inclusive gateway Pay-In floor (paise). Null for non-Banker. */
  min_deposit_minor: number | null
  /** Banker inclusive gateway Pay-In ceiling (paise). Null for non-Banker. */
  max_deposit_minor: number | null
  /** Banker inclusive gateway Pay-Out floor for default banker (paise). Null for non-Banker. */
  min_withdrawal_minor: number | null
  /** Banker inclusive gateway Pay-Out ceiling for default banker (paise). Null for non-Banker. */
  max_withdrawal_minor: number | null
  status: UserStatus
  operational_state: OperationalState
  auto_accept_enabled: boolean
  two_fa_enabled: boolean
  /** True while the user has never set their own password. Derived from `password_changed_at`. */
  require_password_change: boolean
  menus: MenuGrant[]
  /**
   * ACTIVE banking grant rows this user holds. A Banker's effective scope also includes
   * the accounts they own, which arrives with banking in build step 4.
   */
  scope_grant_count: number
  last_login_at: string | null
  created_at: string
}

/** One closed commercial period. Banker percent is what remained after the agent. */
export interface BankerCommercialHistory {
  rate_kind: RateKind
  banker_after_bp: number
  agent_rate_bp: number
  effective_from: string
  effective_to: string
}

/**
 * Current Banker commercial terms.
 * Super Admin and Admin receive the agent and history.
 * A Banker or Operator receives only the two after-agent percents.
 */
export interface BankerCommercial {
  banker_payin_bp: number
  banker_payout_bp: number
  agent_user_id?: string | null
  agent_payin_bp?: number
  agent_payout_bp?: number
  history?: BankerCommercialHistory[]
}

export interface UserDetail extends UserListItem {
  /** The granted ids. An Operator's effective scope is this intersected with their Banker's. */
  scope: BankingScope
  /** Both open kinds for a Banker, empty for every other role. */
  rates: BankerRate[]
}

export interface RevokedSessions {
  revoked: number
}
