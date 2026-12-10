/**
 * Domain unions mirroring the CHECK constraints in docs/02_DATA_MODEL.md.
 *
 * A value added here must be added to the matching CHECK constraint and state
 * machine in the same pull request, per docs/05_RULES_AND_ACCEPTANCE.md section 7.
 */

export const TENANT_STATUSES = [
  'PROVISIONING',
  'PROVISIONING_FAILED',
  'ACTIVE',
  'SUSPENDED',
  'DEGRADED',
  'READ_ONLY',
  'OFFBOARDING',
  'ARCHIVED',
] as const
export type TenantStatus = (typeof TENANT_STATUSES)[number]

/** Tenant statuses that may serve a normal request. */
export const READABLE_TENANT_STATUSES = ['ACTIVE', 'READ_ONLY', 'DEGRADED'] as const

/** Tenant statuses that may create new financial operations. Non-negotiable 12. */
export const WRITABLE_TENANT_STATUSES = ['ACTIVE'] as const

export const USER_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'BANKER',
  'OPERATOR',
  'AUDITOR',
  'MERCHANT',
  'AGENT',
] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_STATUSES = ['ACTIVE', 'DISABLED', 'SUSPENDED'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

export const OPERATIONAL_STATES = ['OFFLINE', 'ONLINE', 'BUSY', 'SUSPENDED'] as const
export type OperationalState = (typeof OPERATIONAL_STATES)[number]

export const MENU_CODES = [
  'DASHBOARD',
  'USERS',
  'MERCHANTS',
  'BANKS',
  'UPI',
  'PAYIN',
  'PAYOUT',
  'UTR',
  'TRANSACTIONS',
  'INTER_TRANSFER',
  'HAWALA',
  'PARTIES',
  'LEDGER',
  'COMMISSION',
  'REPORTS',
  'AUDIT',
  'SETTINGS',
  'GENERAL',
  'SUPPORT',
  'SUPAGO_BANKS',
  'CRICI_BANKS',
  /** Admin-only: Exchange Master deposit + withdrawal routing without full Exchange Master. */
  'ROUTING',
] as const
export type MenuCode = (typeof MENU_CODES)[number]

/**
 * Supago Banks and Crici Banks consoles. False closes the pages, the sidebar,
 * and `/api/v1/supago/banks` plus `/api/v1/crici/banks` with 404.
 * Banker and Operator stay blocked even when this is true.
 */
export const PANEL_BANK_CONSOLE_ENABLED = false

/** Merchant external panel — one panel per merchant. */
export const MERCHANT_INTEGRATION_TYPES = ['NONE', 'SUPAGO', 'CRICI', 'API'] as const
export type MerchantIntegrationType = (typeof MERCHANT_INTEGRATION_TYPES)[number]

/** Origin of a pay-in / pay-out row. API = SafePay247 Gateway API. */
export const TXN_SOURCES = ['MANUAL', 'SUPAGO', 'CRICI', 'API', 'INJECTION', 'MERCHANT'] as const
export type TxnSource = (typeof TXN_SOURCES)[number]

export interface MenuActions {
  can_view: boolean
  can_create: boolean
  can_edit: boolean
  can_approve: boolean
  can_export: boolean
}

/** The eight-item Banker sidebar for Phase 1, per docs/03_MODULES_AND_SCREENS.md section 2.1.1. */
export const PHASE_1_BANKER_MENUS = [
  'DASHBOARD',
  'USERS',
  'BANKS',
  'LEDGER',
  'PAYIN',
  'PAYOUT',
  'UTR',
  'HAWALA',
] as const satisfies readonly MenuCode[]

/** @deprecated Use PHASE_1_BANKER_MENUS */
export const PHASE_1_ADMIN_MENUS = PHASE_1_BANKER_MENUS

/** Commission is charged per kind at independent rates. Decision D9. */
export const RATE_KINDS = ['PAYIN', 'PAYOUT'] as const
export type RateKind = (typeof RATE_KINDS)[number]

export const TRANSACTION_TYPES = [
  'PAYIN',
  'PAYOUT',
  'INTER_TRANSFER',
  'HAWALA',
  'ADJUSTMENT',
  'REFUND',
] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

/** Hawala debit/credit counterparty kind. */
export const HAWALA_PARTY_KINDS = ['PARTY', 'MERCHANT', 'BANKER', 'AGENT'] as const
export type HawalaPartyKind = (typeof HAWALA_PARTY_KINDS)[number]

/** FROM_TO: debit = gives, credit = receives. LEGACY: pre-0056 Agent payment rows. */
export const HAWALA_DIRECTION_RULES = ['FROM_TO', 'LEGACY'] as const
export type HawalaDirectionRule = (typeof HAWALA_DIRECTION_RULES)[number]

export const PARTY_STATUSES = ['ACTIVE', 'DISABLED', 'CLOSED'] as const
export type PartyStatus = (typeof PARTY_STATUSES)[number]

/** Same lifecycle as legacy inter_transfers. */
export const HAWALA_STATUSES = [
  'CREATED',
  'PENDING_APPROVAL',
  'APPROVED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'REJECTED',
  'CANCELLED',
] as const
export type HawalaStatus = (typeof HAWALA_STATUSES)[number]

export const PAYIN_STATUSES = [
  'INITIATE',
  'IN_PROCESS',
  'COMPLETED',
  'REJECTED',
  'REFUND',
] as const
export type PayinStatus = (typeof PAYIN_STATUSES)[number]

export const PAYOUT_STATUSES = [
  'INITIATE',
  'COMPLETED',
  'REJECTED',
] as const
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number]

export const TRANSFER_TYPES = [
  'BANKER_TO_BANKER',
  'BANKER_TO_SUPER_ADMIN',
  'SUPER_ADMIN_TO_BANKER',
  'SELF_TRANSFER',
] as const
export type TransferType = (typeof TRANSFER_TYPES)[number]

export const INTER_TRANSFER_STATUSES = [
  'CREATED',
  'PENDING_APPROVAL',
  'APPROVED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'REJECTED',
  'CANCELLED',
] as const
export type InterTransferStatus = (typeof INTER_TRANSFER_STATUSES)[number]

export const MERCHANT_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED'] as const
export type MerchantStatus = (typeof MERCHANT_STATUSES)[number]

/** Reference prefixes per type, from docs/03_MODULES_AND_SCREENS.md section 4.20. */
export const REFERENCE_PREFIX = {
  PAYIN: 'TXN',
  PAYOUT: 'PRT',
  INTER_TRANSFER: 'HAW',
  HAWALA: 'HAW',
  ADJUSTMENT: 'ADJ',
  REFUND: 'REF',
} as const satisfies Record<TransactionType, string>

export const UTR_SOURCES = ['MANUAL', 'EXTENSION', 'API'] as const
export type UtrSource = (typeof UTR_SOURCES)[number]

export const UTR_STATUSES = [
  'PENDING',
  'UNCLAIMED',
  'COMPLETED',
  'DELETED',
] as const
export type UtrStatus = (typeof UTR_STATUSES)[number]

export const BANKING_STATUSES = [
  'PENDING_APPROVAL',
  'ACTIVE',
  'DISABLED',
  'REJECTED',
  'CLOSED',
] as const
export type BankingStatus = (typeof BANKING_STATUSES)[number]

/** Banking statuses eligible for routing, assignment, pay-out source or transfer. Rule R11. */
export const TRANSACTABLE_BANKING_STATUSES = ['ACTIVE'] as const

export const BANK_ACCOUNT_TYPES = ['CURRENT', 'SAVINGS', 'OTHER'] as const
export type BankAccountType = (typeof BANK_ACCOUNT_TYPES)[number]

export const BANK_PURPOSES = ['COLLECTION', 'DISTRIBUTION', 'BOTH'] as const
export type BankPurpose = (typeof BANK_PURPOSES)[number]

/** Gateway / CRM collection instrument kind. UPI stays on bank+upi tables; others are sibling rows. */
export const PAYMENT_METHODS = ['UPI', 'MANUAL_BANK', 'USDT_TRC20'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/**
 * Pay-in row method, including the Gateway hosted-chooser shell before the player picks.
 * Allocators and instrument create only use `PaymentMethod` (never PENDING_METHOD).
 */
export const PAYIN_PAYMENT_METHODS = ['UPI', 'MANUAL_BANK', 'USDT_TRC20', 'PENDING_METHOD'] as const
export type PayinPaymentMethod = (typeof PAYIN_PAYMENT_METHODS)[number]

export const LEDGER_DIRECTIONS = ['DEBIT', 'CREDIT'] as const
export type LedgerDirection = (typeof LEDGER_DIRECTIONS)[number]

export const DEPLOYMENT_MODES = ['MULTI_TENANT', 'SINGLE_TENANT'] as const
export type DeploymentMode = (typeof DEPLOYMENT_MODES)[number]
