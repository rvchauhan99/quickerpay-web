'use client'

import { useCallback, useEffect, useState } from 'react'
import type { TenantSettingsView } from '@quickerpay/shared-types'
import { AppShell } from '@/components/layout/AppShell'
import { ErrorAlert, PageLoading } from '@/components/ui/PageHeader'
import { FormShell } from '@/components/forms/FormShell'
import { FormSection } from '@/components/forms/FormSection'
import { FormGrid } from '@/components/forms/FormGrid'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { MoneyInput } from '@/components/forms/MoneyInput'
import { apiRequest, ApiClientError } from '@/lib/api'
import {
  type AppearanceState,
  DEFAULT_DENSITY,
  DENSITY_OPTIONS,
  persistAppearance,
  readAppearance,
  resetAppearance,
} from '@/lib/theme'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/forms/Checkbox'
import { useTenantScreen } from '@/lib/useTenantScreen'

const emptyAppearance = (): AppearanceState => ({ density: DEFAULT_DENSITY })

export default function SettingsPage() {
  const { ready, user, menus, accessToken, allowed, Forbidden } = useTenantScreen('SETTINGS')
  const [settings, setSettings] = useState<TenantSettingsView | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [appearance, setAppearance] = useState<AppearanceState>(emptyAppearance)

  const load = useCallback(async () => {
    if (!accessToken) return
    setSettings(await apiRequest<TenantSettingsView>('/api/v1/settings', { token: accessToken }))
  }, [accessToken])

  useEffect(() => {
    if (ready && allowed) void load().catch((caught) => {
      setError(caught instanceof ApiClientError ? caught.message : 'Could not load')
    })
  }, [ready, allowed, load])

  useEffect(() => {
    setAppearance(readAppearance())
  }, [])

  const commitAppearance = (partial: Partial<AppearanceState>) => {
    setAppearance(persistAppearance(partial))
  }

  const handleResetAppearance = () => {
    setAppearance(resetAppearance())
  }

  const handleSave = async () => {
    if (!accessToken || !settings) return
    setError(null)
    setSaved(false)
    try {
      const next = await apiRequest<TenantSettingsView>('/api/v1/settings', {
        method: 'PATCH',
        token: accessToken,
        body: {
          require_banking_approval: settings.require_banking_approval,
          hawala_approval_above_minor: settings.hawala_approval_above_minor,
          allow_negative_margin: settings.allow_negative_margin,
          confirmation: confirmation || undefined,
        },
      })
      setSettings(next)
      setConfirmation('')
      setSaved(true)
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Could not save')
    }
  }

  if (!ready || !user) return <PageLoading />
  if (!allowed) return Forbidden
  if (!settings) return <PageLoading />

  return (
    <AppShell title="Settings" role={user.role} menus={menus}>
      <div className="mb-qp-gap">
        {saved ? <ErrorAlert message="Settings saved successfully" type="success" /> : null}
        <ErrorAlert message={error} />
      </div>
      <FormShell submitLabel="Save" onSubmit={() => void handleSave()}>
        <FormSection title="Configuration" description="General platform rules and limits.">
          <FormGrid>
            <FormField label="Require banking approval">
              <div className="flex h-qp-ctl items-center">
                <Checkbox
                  checked={settings.require_banking_approval}
                  onChange={(event) => setSettings({ ...settings, require_banking_approval: event.target.checked })}
                />
              </div>
            </FormField>
            <FormField label="Hawala approval above (rupees)">
              <MoneyInput
                id="hawala-approval-above"
                valueMinor={settings.hawala_approval_above_minor}
                onChangeMinor={(amountMinor) =>
                  setSettings({ ...settings, hawala_approval_above_minor: amountMinor })
                }
                wholeRupees
              />
            </FormField>
            <FormField label="Allow negative margin">
              <div className="flex h-qp-ctl items-center">
                <Checkbox
                  checked={settings.allow_negative_margin}
                  onChange={(event) => setSettings({ ...settings, allow_negative_margin: event.target.checked })}
                />
              </div>
            </FormField>
            {settings.allow_negative_margin ? (
              <FormField label="Type ALLOW_NEGATIVE_MARGIN to confirm" required>
                <Input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
              </FormField>
            ) : null}
          </FormGrid>
        </FormSection>
      </FormShell>

      <section className="qp-panel mt-qp-gap p-qp-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-qp-ink">Appearance</h2>
            <p className="mt-1 text-xs text-qp-subtle">Layout density. Applies in this browser only.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleResetAppearance} aria-label="Reset appearance to defaults">
            Reset defaults
          </Button>
        </div>

        <div className="mt-qp-gap flex flex-wrap gap-2" role="radiogroup" aria-label="Layout density">
          {DENSITY_OPTIONS.map((option) => {
            const selected = appearance.density === option.id
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={option.label}
                onClick={() => commitAppearance({ density: option.id })}
                className={[
                  'flex min-w-[12rem] flex-col items-start rounded-qp border px-3.5 py-2.5 text-left transition-colors',
                  selected
                    ? 'border-qp-primary bg-qp-primary-light'
                    : 'border-qp-border bg-qp-card hover:border-qp-border-dark',
                ].join(' ')}
              >
                <span className="text-[13px] font-semibold text-qp-ink">{option.label}</span>
                <span className="mt-0.5 text-xs text-qp-subtle">{option.hint}</span>
              </button>
            )
          })}
        </div>
      </section>

      <p className="mt-3 text-[13px] text-qp-subtle">
        <a className="font-medium text-qp-primary underline-offset-2 hover:underline" href="/settings/extension-devices">
          Extension devices
        </a>
        {' · '}
        <a className="font-medium text-qp-primary underline-offset-2 hover:underline" href="/settings/bot-devices">
          Ops bot devices
        </a>
      </p>
    </AppShell>
  )
}
