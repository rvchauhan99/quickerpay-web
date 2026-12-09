'use client'

import { createContext, useContext, useLayoutEffect } from 'react'

/**
 * Lets a screen's own Back control (FilterBar, PageHeader back link) tell the
 * AppShell top bar to hide its fallback Back arrow, so a screen never shows two.
 * The value counts registrations; AppShell shows its arrow only at zero.
 */
export const PageBackContext = createContext<((delta: 1 | -1) => void) | null>(null)

/** Register while mounted. Pass false to skip (e.g. PageHeader without backHref). */
export function useRegisterPageBack(active = true) {
  const register = useContext(PageBackContext)
  // Layout effect: the top bar re-renders before paint, so the arrow never flashes.
  useLayoutEffect(() => {
    if (!register || !active) return
    register(1)
    return () => register(-1)
  }, [register, active])
}

/**
 * Element in the AppShell top bar (right of the title) where PageHeader portals its
 * primary action, e.g. "Create Banker", so the page body starts with filters/content.
 */
export const HeaderActionsSlotContext = createContext<HTMLElement | null>(null)
