/**
 * Browser-only appearance (localStorage). No API.
 *
 * The console has one fixed look (docs/09_FRONTEND.md §5). The only per-browser
 * preference is layout density. Keys from the retired colour / panel / surface
 * pickers are cleared on boot so they cannot leak inline vars back in.
 */

export const DENSITY_STORAGE_KEY = 'qp.ui.density'

/** Retired appearance keys (colour theme, sidebar panel, surface) — removed on boot. */
export const RETIRED_APPEARANCE_KEYS = [
  'qp.ui.colorTheme',
  'qp.ui.primaryHex',
  'qp.ui.panelStyle',
  'qp.ui.panelHex',
  'qp.ui.surfaceStyle',
  'qp.ui.surfaceHex',
] as const

export const DENSITY_IDS = ['comfortable', 'compact'] as const
export type DensityId = (typeof DENSITY_IDS)[number]

export const DEFAULT_DENSITY: DensityId = 'comfortable'

export const DENSITY_OPTIONS: ReadonlyArray<{ id: DensityId; label: string; hint: string }> = [
  { id: 'comfortable', label: 'Comfortable', hint: 'Roomy rows and larger controls (default)' },
  { id: 'compact', label: 'Compact', hint: 'More rows and fields per screen' },
]

export interface AppearanceState {
  density: DensityId
}

export function isDensityId(value: string | null | undefined): value is DensityId {
  return DENSITY_IDS.includes(value as DensityId)
}

function defaultAppearance(): AppearanceState {
  return { density: DEFAULT_DENSITY }
}

export function readAppearance(): AppearanceState {
  if (typeof window === 'undefined') return defaultAppearance()
  try {
    const raw = window.localStorage.getItem(DENSITY_STORAGE_KEY)
    return { density: isDensityId(raw) ? raw : DEFAULT_DENSITY }
  } catch {
    return defaultAppearance()
  }
}

/** Apply appearance to <html>. Does not write localStorage. */
export function applyAppearance(state?: Partial<AppearanceState>): AppearanceState {
  const next: AppearanceState = { density: state?.density ?? readAppearance().density }
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.density = next.density
  }
  return next
}

export function persistAppearance(partial: Partial<AppearanceState>): AppearanceState {
  const next: AppearanceState = { density: partial.density ?? readAppearance().density }
  try {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, next.density)
  } catch {
    // Private mode — still apply for this session.
  }
  return applyAppearance(next)
}

export function resetAppearance(): AppearanceState {
  try {
    window.localStorage.removeItem(DENSITY_STORAGE_KEY)
  } catch {
    // ignore
  }
  return applyAppearance(defaultAppearance())
}

/**
 * Inline boot script for root layout — restores density before paint and clears
 * retired appearance keys. Keep logic self-contained (no imports).
 */
export const THEME_BOOT_SCRIPT = `(function(){
  var root=document.documentElement;
  try {
    var retired=${JSON.stringify([...RETIRED_APPEARANCE_KEYS])};
    for(var i=0;i<retired.length;i++){localStorage.removeItem(retired[i]);}
    var densities=${JSON.stringify([...DENSITY_IDS])};
    var density=localStorage.getItem(${JSON.stringify(DENSITY_STORAGE_KEY)});
    if(densities.indexOf(density)<0) density=${JSON.stringify(DEFAULT_DENSITY)};
    root.dataset.density=density;
  } catch(e) {
    root.dataset.density=${JSON.stringify(DEFAULT_DENSITY)};
  }
})();`
