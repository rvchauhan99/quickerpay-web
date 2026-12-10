/**
 * Role menu ceilings shared by API and Web.
 * A grant may only narrow these; docs/01_BUSINESS_MODEL.md section 2.
 */

import type { MenuCode, UserRole } from './domain'
import { MENU_CODES } from './domain'
import { MENU_ACTIONS, type MenuAction } from './auth'
import type { MenuActions } from './domain'

const ALL_ACTIONS = MENU_ACTIONS
const VIEW_ONLY: readonly MenuAction[] = ['can_view']
const VIEW_EXPORT: readonly MenuAction[] = ['can_view', 'can_export']
const WORK: readonly MenuAction[] = ['can_view', 'can_create', 'can_edit']
const WORK_EXPORT: readonly MenuAction[] = ['can_view', 'can_create', 'can_edit', 'can_export']

type MenuCeiling = Partial<Record<MenuCode, readonly MenuAction[]>>

/** Reserved for V2 Support CRM — not grantable; no Phase 1 screen. */
const GRANTABLE_MENU_CODES = MENU_CODES.filter((menu) => menu !== 'SUPPORT')

/**
 * ROUTING: Exchange Master deposit + withdrawal routing only (Admin's screen).
 * Super Admin holds it so it can grant it; an Auditor never holds it.
 */
const ROUTING_ACTIONS: readonly MenuAction[] = ['can_view', 'can_edit']

const SUPER_ADMIN_CEILING: MenuCeiling = Object.fromEntries(
  GRANTABLE_MENU_CODES.map((menu) => [menu, menu === 'ROUTING' ? ROUTING_ACTIONS : ALL_ACTIONS]),
)

const BANKER_CEILING: MenuCeiling = {
  DASHBOARD: VIEW_ONLY,
  USERS: WORK,
  BANKS: WORK,
  UPI: WORK,
  PAYIN: [...WORK_EXPORT, 'can_approve'],
  PAYOUT: WORK_EXPORT,
  UTR: WORK,
  TRANSACTIONS: VIEW_EXPORT,
  HAWALA: ['can_view', 'can_create'],
  PARTIES: VIEW_ONLY,
  LEDGER: VIEW_EXPORT,
  COMMISSION: VIEW_ONLY,
  REPORTS: VIEW_EXPORT,
  AUDIT: VIEW_ONLY,
}

const ADMIN_CEILING: MenuCeiling = SUPER_ADMIN_CEILING

const OPERATOR_CEILING: MenuCeiling = {
  DASHBOARD: VIEW_ONLY,
  PAYIN: WORK,
  PAYOUT: WORK,
  UTR: WORK,
  TRANSACTIONS: VIEW_ONLY,
  LEDGER: VIEW_ONLY,
  AUDIT: VIEW_ONLY,
}

const AUDITOR_CEILING: MenuCeiling = Object.fromEntries(
  GRANTABLE_MENU_CODES.filter((menu) => menu !== 'SETTINGS' && menu !== 'ROUTING').map((menu) => [menu, VIEW_EXPORT]),
)

/** Exchange Master portal: read-only except Add Pay-In and bank-only withdrawal entry. */
const MERCHANT_CEILING: MenuCeiling = {
  DASHBOARD: VIEW_ONLY,
  PAYIN: ['can_view', 'can_create'],
  PAYOUT: ['can_view', 'can_create'],
  TRANSACTIONS: VIEW_ONLY,
  /** Derived Exchange statement (PAYIN/CHARGES/…), not Hawala MERCHANT_BALANCE. */
  LEDGER: VIEW_EXPORT,
  /** Own-leg Hawala list (UI: Inter Transfer). */
  HAWALA: VIEW_EXPORT,
  /** Owner login only: manage the merchant's Staff logins. Never granted to Staff. */
  USERS: WORK,
}

/** Agent: read-only across Exchanges where merchants.agent_user_id = me. */
const AGENT_CEILING: MenuCeiling = {
  DASHBOARD: VIEW_ONLY,
  TRANSACTIONS: VIEW_EXPORT,
  COMMISSION: VIEW_EXPORT,
  REPORTS: VIEW_EXPORT,
}

const CEILINGS: Record<UserRole, MenuCeiling> = {
  SUPER_ADMIN: SUPER_ADMIN_CEILING,
  ADMIN: ADMIN_CEILING,
  BANKER: BANKER_CEILING,
  OPERATOR: OPERATOR_CEILING,
  AUDITOR: AUDITOR_CEILING,
  MERCHANT: MERCHANT_CEILING,
  AGENT: AGENT_CEILING,
}

const CREATABLE_ROLES: Record<UserRole, readonly UserRole[]> = {
  SUPER_ADMIN: ['BANKER', 'ADMIN', 'OPERATOR', 'AUDITOR', 'AGENT'],
  BANKER: ['OPERATOR'],
  /** Agents Master: Admin may mint Agents (read-only introducers), not Bankers. */
  ADMIN: ['AGENT'],
  OPERATOR: [],
  AUDITOR: [],
  MERCHANT: [],
  AGENT: [],
}

export function isTenantWideRole(role: UserRole): boolean {
  return role === 'SUPER_ADMIN' || role === 'AUDITOR' || role === 'ADMIN'
}

/**
 * Who may put a Banker on a withdrawal: view the unassigned queue, bulk-assign
 * by amount, and reassign. Super Admin and Admin only — a Banker never assigns
 * to itself and an Operator never assigns for its Banker.
 *
 * Accepts `undefined` so a screen can ask before the session user has loaded.
 */
export function canAssignPayoutBanker(role: UserRole | undefined): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN'
}

/** Menus a merchant Staff login may hold (every portal menu except USERS). */
export const MERCHANT_STAFF_MENUS: readonly MenuCode[] = [
  'DASHBOARD',
  'PAYIN',
  'PAYOUT',
  'TRANSACTIONS',
  'LEDGER',
  'HAWALA',
] as const

/** Menus the merchant Owner login holds: every Staff menu plus USERS. */
export const MERCHANT_PORTAL_MENUS: readonly MenuCode[] = [...MERCHANT_STAFF_MENUS, 'USERS'] as const

export function roleAllows(role: UserRole, menu: MenuCode, action: MenuAction): boolean {
  return CEILINGS[role][menu]?.includes(action) ?? false
}

export function rolesCreatableBy(role: UserRole): readonly UserRole[] {
  return CREATABLE_ROLES[role]
}

export function canCreateRole(creator: UserRole, target: UserRole): boolean {
  return CREATABLE_ROLES[creator].includes(target)
}

/** Menus a role may hold at all (for create-user forms). */
export function menusForRole(role: UserRole): MenuCode[] {
  return Object.keys(CEILINGS[role]) as MenuCode[]
}

/** Max flags the role ceiling allows for one menu. */
export function preferredGrantForMenu(role: UserRole, menu: MenuCode): MenuActions {
  return {
    can_view: roleAllows(role, menu, 'can_view'),
    can_create: roleAllows(role, menu, 'can_create'),
    can_edit: roleAllows(role, menu, 'can_edit'),
    can_approve: roleAllows(role, menu, 'can_approve'),
    can_export: roleAllows(role, menu, 'can_export'),
  }
}

/** Clamp desired flags to the role ceiling (and optionally to a grantor's held flags). */
export function clampMenuGrant(
  role: UserRole,
  menu: MenuCode,
  desired: Partial<MenuActions>,
  grantor?: Partial<MenuActions> | null,
): MenuActions {
  const ceiling = preferredGrantForMenu(role, menu)
  const g = grantor ?? null
  return {
    can_view: Boolean(desired.can_view) && ceiling.can_view && (g ? Boolean(g.can_view) : true),
    can_create: Boolean(desired.can_create) && ceiling.can_create && (g ? Boolean(g.can_create) : true),
    can_edit: Boolean(desired.can_edit) && ceiling.can_edit && (g ? Boolean(g.can_edit) : true),
    can_approve: Boolean(desired.can_approve) && ceiling.can_approve && (g ? Boolean(g.can_approve) : true),
    can_export: Boolean(desired.can_export) && ceiling.can_export && (g ? Boolean(g.can_export) : true),
  }
}
