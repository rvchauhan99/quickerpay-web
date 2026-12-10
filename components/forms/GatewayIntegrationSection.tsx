'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import type {
  GatewayConfigView,
  GatewayDeliveryItem,
  GatewaySecretReveal,
} from '@quickerpay/shared-types'
import { FormField } from '@/components/forms/FormField'
import { FormGrid } from '@/components/forms/FormGrid'
import { FormSection } from '@/components/forms/FormSection'
import { Input } from '@/components/forms/Input'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CopyButton } from '@/components/ui/CopyButton'
import { PayoutAuthenticatorReveal } from '@/components/forms/PayoutAuthenticatorReveal'
import { DataTable, EmptyState, StatusBadge } from '@/components/ui/FilterBar'
import { Modal } from '@/components/ui/Modal'
import { DangerButton, ErrorAlert, OutlineButton, PrimaryButton } from '@/components/ui/PageHeader'
import { ApiClientError, apiRequest } from '@/lib/api'
import { copyText } from '@/lib/copy'
import { formatDateTimeIst } from '@/lib/datetime'

interface GatewayIntegrationSectionProps {
  merchantId: string
  /** A merchant already on Supago or Crici cannot switch to the Gateway API. */
  panelLocked: boolean
  canEdit: boolean
  onChanged: () => void
}

interface DeliveryPage {
  items: GatewayDeliveryItem[]
  page: number
  page_size: number
  total: number
}

/**
 * Callback URL, webhook secret, key rotation and the pay-out authenticator live on the
 * merchant form and the Authenticator rail, so this card does not repeat them. Base URL and
 * return hosts stay at their defaults and are not shown. Payment expiry (in minutes) and the
 * IP allowlist (blank = every IP allowed) are edited here.
 */
type PendingConfirm =
  | { kind: 'revoke'; keyId: string; prefix: string }
  | { kind: 'status'; next: 'ACTIVE' | 'DISABLED' }

const DELIVERY_PAGE_SIZE = 10
const MAX_EXPIRY_MINUTES = 1440

function parseIpList(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map((ip) => ip.trim())
    .filter((ip) => ip.length > 0)
}

function formatWhen(value: string | null): string {
  return formatDateTimeIst(value)
}

function errorText(caught: unknown, fallback: string): string {
  return caught instanceof ApiClientError ? caught.displayMessage() : fallback
}

export function GatewayIntegrationSection({ merchantId, panelLocked, canEdit, onChanged }: GatewayIntegrationSectionProps) {
  const [config, setConfig] = useState<GatewayConfigView | null>(null)
  const [deliveries, setDeliveries] = useState<DeliveryPage | null>(null)
  const [deliveryPage, setDeliveryPage] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [reveal, setReveal] = useState<GatewaySecretReveal | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null)
  const [newKeyLabel, setNewKeyLabel] = useState('')
  const [expiryMinutesDraft, setExpiryMinutesDraft] = useState('')
  const [ipAllowlistDraft, setIpAllowlistDraft] = useState('')

  const base = `/api/v1/merchants/${merchantId}/gateway`

  const applyConfig = useCallback((next: GatewayConfigView) => {
    setConfig(next)
    setExpiryMinutesDraft(String(Math.round(next.payin_expiry_seconds / 60)))
    setIpAllowlistDraft(next.ip_allowlist.join(', '))
  }, [])

  const loadConfig = useCallback(async () => {
    try {
      applyConfig(await apiRequest<GatewayConfigView>(base))
      setError(null)
    } catch (caught) {
      setError(errorText(caught, 'Could not load API integration'))
    }
  }, [applyConfig, base])

  const loadDeliveries = useCallback(async () => {
    try {
      setDeliveries(
        await apiRequest<DeliveryPage>(`${base}/deliveries?page=${deliveryPage}&page_size=${DELIVERY_PAGE_SIZE}`),
      )
    } catch (caught) {
      setError(errorText(caught, 'Could not load the delivery log'))
    }
  }, [base, deliveryPage])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  useEffect(() => {
    if (config?.enabled) void loadDeliveries()
  }, [config?.enabled, loadDeliveries])

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label)
    try {
      await action()
    } catch (caught) {
      toast.error(errorText(caught, 'Request failed'))
    } finally {
      setBusy(null)
    }
  }

  const handleEnable = () =>
    run('enable', async () => {
      const result = await apiRequest<GatewaySecretReveal & { config: GatewayConfigView }>(`${base}/enable`, {
        method: 'POST',
      })
      const { config, ...secrets } = result
      applyConfig(config)
      setReveal(secrets)
      toast.success('API integration enabled')
      onChanged()
    })

  const handleCreateKey = () =>
    run('key', async () => {
      const result = await apiRequest<GatewaySecretReveal>(`${base}/keys`, {
        method: 'POST',
        body: newKeyLabel.trim() ? { label: newKeyLabel.trim() } : {},
      })
      setReveal(result)
      setNewKeyLabel('')
      await loadConfig()
      onChanged()
    })

  const handleSaveSettings = () => {
    const trimmed = expiryMinutesDraft.trim()
    const minutes = Number(trimmed)
    if (!/^\d+$/.test(trimmed) || minutes < 1 || minutes > MAX_EXPIRY_MINUTES) {
      toast.error(`Payment expiry must be a whole number of minutes from 1 to ${MAX_EXPIRY_MINUTES}`)
      return
    }
    void run('settings', async () => {
      await apiRequest(base, {
        method: 'PATCH',
        body: { payin_expiry_seconds: minutes * 60, ip_allowlist: parseIpList(ipAllowlistDraft) },
      })
      toast.success('Settings saved')
      await loadConfig()
      onChanged()
    })
  }

  const handleTestWebhook = () =>
    run('test', async () => {
      const result = await apiRequest<GatewayDeliveryItem>(`${base}/webhook-test`, { method: 'POST' })
      if (result.status === 'DELIVERED') toast.success(`Test webhook delivered (HTTP ${result.last_http_status ?? '—'})`)
      else toast.error(`Test webhook not delivered: ${result.last_error ?? `HTTP ${result.last_http_status ?? '—'}`}`)
      await loadDeliveries()
    })

  const handleResend = (deliveryId: string) =>
    run(`resend-${deliveryId}`, async () => {
      const result = await apiRequest<GatewayDeliveryItem>(`${base}/deliveries/${deliveryId}/resend`, { method: 'POST' })
      if (result.status === 'DELIVERED') toast.success('Webhook delivered')
      else toast.error(`Not delivered: ${result.last_error ?? `HTTP ${result.last_http_status ?? '—'}`}`)
      await loadDeliveries()
    })

  const handleCopyDelivery = async (delivery: GatewayDeliveryItem) => {
    const text = JSON.stringify(
      {
        id: delivery.id,
        event: delivery.event,
        entity_type: delivery.entity_type,
        entity_id: delivery.entity_id,
        status: delivery.status,
        attempts: delivery.attempts,
        last_http_status: delivery.last_http_status,
        last_error: delivery.last_error,
        created_at: delivery.created_at,
        payload: delivery.payload,
      },
      null,
      2,
    )
    const ok = await copyText(text)
    if (ok) toast.success('Delivery copied')
    else toast.error('Could not copy')
  }

  const handleConfirm = () => {
    const pending = pendingConfirm
    if (!pending) return
    void run('confirm', async () => {
      if (pending.kind === 'revoke') {
        await apiRequest(`${base}/keys/${pending.keyId}/revoke`, { method: 'POST' })
        toast.success('Key revoked')
      }
      if (pending.kind === 'status') {
        await apiRequest(base, { method: 'PATCH', body: { status: pending.next } })
        toast.success(pending.next === 'ACTIVE' ? 'API access enabled' : 'API access disabled')
      }
      setPendingConfirm(null)
      await loadConfig()
      onChanged()
    })
  }

  if (!config) {
    return (
      <FormSection title="API Integration">
        {error ? <ErrorAlert message={error} /> : <p className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>Loading…</p>}
      </FormSection>
    )
  }

  if (!config.enabled) {
    return (
      <FormSection
        title="API Integration"
        description="Pay-Ins and Pay-Outs by API key; signed webhooks."
      >
        {panelLocked || config.integration_type === 'SUPAGO' || config.integration_type === 'CRICI' ? (
          <p className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>
            Not available: this exchange master uses a panel integration. One integration per exchange master.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={() => void handleEnable()} loading={busy === 'enable'} disabled={!canEdit || busy !== null}>
              Enable API integration
            </PrimaryButton>
            <span className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>
              Locks this exchange master to the Gateway API. The API key and webhook secret can be copied again
              from the main form.
            </span>
          </div>
        )}
      </FormSection>
    )
  }

  const isActive = config.status === 'ACTIVE'

  return (
    <>
      <FormSection
        title="API Integration"
        description="Callback URL, API key and webhook secret are on the main form."
      >
        {error ? (
          <div className="mb-3">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        <FormGrid cols={2}>
          <FormField label="Status" wrap>
            <div className="flex h-qp-ctl items-center gap-2">
              <StatusBadge status={config.status ?? 'DISABLED'} />
            </div>
          </FormField>
          <FormField label="Payment expiry (minutes)" hint="How long a pay-in link stays open. Default 15.">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_EXPIRY_MINUTES}
              step={1}
              value={expiryMinutesDraft}
              onChange={(event) => setExpiryMinutesDraft(event.target.value)}
              disabled={!canEdit}
              aria-label="Payment expiry (minutes)"
            />
          </FormField>
          <FormField
            label="Allowed IPs"
            hint="Separate with commas. Leave blank to allow all IPs; requests from other IPs are blocked."
          >
            <Input
              value={ipAllowlistDraft}
              onChange={(event) => setIpAllowlistDraft(event.target.value)}
              placeholder="All IPs allowed"
              disabled={!canEdit}
              aria-label="Allowed IPs"
            />
          </FormField>
        </FormGrid>
        {canEdit ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton onClick={handleSaveSettings} loading={busy === 'settings'} disabled={busy !== null}>
              Save settings
            </PrimaryButton>
            <OutlineButton onClick={() => void handleTestWebhook()} disabled={busy !== null || !config.webhook_url || !isActive}>
              {busy === 'test' ? 'Sending…' : 'Send test webhook'}
            </OutlineButton>
            {isActive ? (
              <DangerButton onClick={() => setPendingConfirm({ kind: 'status', next: 'DISABLED' })} disabled={busy !== null}>
                Disable API access
              </DangerButton>
            ) : (
              <OutlineButton onClick={() => setPendingConfirm({ kind: 'status', next: 'ACTIVE' })} disabled={busy !== null}>
                Enable API access
              </OutlineButton>
            )}
          </div>
        ) : null}
      </FormSection>

      <FormSection title="API keys">
        <DataTable
          columns={[
            { key: 'prefix', heading: 'KEY PREFIX' },
            { key: 'label', heading: 'LABEL' },
            { key: 'status', heading: 'STATUS' },
            { key: 'last_used', heading: 'LAST USED' },
            { key: 'expires', heading: 'EXPIRES' },
            { key: 'actions', heading: 'ACTIONS' },
          ]}
          rows={config.keys.map((key) => ({
            _rowKey: key.id,
            prefix: <span className="font-mono text-xs">{key.key_prefix}…</span>,
            label: key.label,
            status: <StatusBadge status={key.status} />,
            last_used: formatWhen(key.last_used_at),
            expires: formatWhen(key.expires_at),
            actions:
              canEdit && key.status === 'ACTIVE' ? (
                <div className="flex gap-2">
                  <DangerButton
                    onClick={() => setPendingConfirm({ kind: 'revoke', keyId: key.id, prefix: key.key_prefix })}
                    disabled={busy !== null}
                  >
                    Revoke
                  </DangerButton>
                </div>
              ) : (
                '—'
              ),
          }))}
          empty={<EmptyState message="No API keys" />}
        />
        {canEdit ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <FormField label="New key label" width="lg">
              <Input
                value={newKeyLabel}
                onChange={(event) => setNewKeyLabel(event.target.value)}
                placeholder="default"
                maxLength={60}
                aria-label="New key label"
              />
            </FormField>
            <PrimaryButton onClick={() => void handleCreateKey()} loading={busy === 'key'} disabled={busy !== null}>
              Create key
            </PrimaryButton>
          </div>
        ) : null}
      </FormSection>

      <FormSection title="Webhook delivery log">
        <div className="mb-2 flex justify-end">
          <OutlineButton onClick={() => void loadDeliveries()} disabled={busy !== null}>
            Reload
          </OutlineButton>
        </div>
        <DataTable
          columns={[
            { key: 'event', heading: 'EVENT' },
            { key: 'entity', heading: 'ENTITY' },
            { key: 'status', heading: 'STATUS' },
            { key: 'attempts', heading: 'ATTEMPTS' },
            { key: 'http', heading: 'LAST HTTP' },
            { key: 'created', heading: 'CREATED' },
            { key: 'actions', heading: 'ACTIONS' },
          ]}
          rows={(deliveries?.items ?? []).map((delivery) => ({
            _rowKey: delivery.id,
            event: <span className="font-mono text-xs">{delivery.event}</span>,
            entity: <span className="font-mono text-xs">{delivery.entity_id.slice(0, 8)}</span>,
            status: <StatusBadge status={delivery.status} />,
            attempts: delivery.attempts,
            http: delivery.last_http_status ?? (delivery.last_error ? 'error' : '—'),
            created: formatWhen(delivery.created_at),
            actions: (
              <div className="flex flex-wrap items-center gap-2">
                <OutlineButton onClick={() => void handleCopyDelivery(delivery)} disabled={busy !== null}>
                  Copy
                </OutlineButton>
                {canEdit ? (
                  <OutlineButton
                    onClick={() => void handleResend(delivery.id)}
                    disabled={busy !== null || !config.webhook_url}
                  >
                    {busy === `resend-${delivery.id}` ? 'Sending…' : 'Resend'}
                  </OutlineButton>
                ) : null}
              </div>
            ),
          }))}
          empty={<EmptyState message="No webhook deliveries yet" />}
          pagination={deliveries ? { page: deliveries.page, page_size: deliveries.page_size, total: deliveries.total } : undefined}
          onPage={setDeliveryPage}
        />
      </FormSection>

      {reveal ? (
        <Modal
          title="Copy these now"
          size="lg"
          footer={
            <div className="flex justify-end">
              <PrimaryButton onClick={() => setReveal(null)}>I have stored them</PrimaryButton>
            </div>
          }
        >
          <p className="mb-3 text-xs" style={{ color: 'var(--qp-text-muted)' }}>
            Store these in the panel&apos;s secret store. You can copy the live API key and webhook secret again
            from the main form.
          </p>
          {reveal.api_key ? (
            <FormField label="API key (x-api-key header)" wrap>
              <div className="flex min-w-0 items-center gap-2">
                <Input value={reveal.api_key} readOnly className="min-w-0 flex-1 font-mono" aria-label="API key" />
                <span className="shrink-0">
                  <CopyButton
                    value={reveal.api_key}
                    label="Copy full API key"
                    successMessage="Copied full API key"
                  />
                </span>
              </div>
            </FormField>
          ) : null}
          {reveal.webhook_secret ? (
            <div className="mt-3">
              <FormField label="Webhook secret (verifies x-sp-signature)" wrap>
                <div className="flex min-w-0 items-center gap-2">
                  <Input value={reveal.webhook_secret} readOnly className="min-w-0 flex-1 font-mono" aria-label="Webhook secret" />
                  <span className="shrink-0">
                    <CopyButton
                      value={reveal.webhook_secret}
                      label="Copy full webhook secret"
                      successMessage="Copied full webhook secret"
                    />
                  </span>
                </div>
              </FormField>
            </div>
          ) : null}
          <PayoutAuthenticatorReveal reveal={reveal} />
        </Modal>
      ) : null}

      {pendingConfirm?.kind === 'revoke' ? (
        <ConfirmDialog
          title={`Revoke key ${pendingConfirm.prefix}…?`}
          subtitle="The key stops working on the next request. This cannot be undone."
          confirmLabel="Revoke"
          loading={busy === 'confirm'}
          onConfirm={handleConfirm}
          onCancel={() => setPendingConfirm(null)}
        />
      ) : null}
      {pendingConfirm?.kind === 'status' ? (
        <ConfirmDialog
          title={pendingConfirm.next === 'DISABLED' ? 'Disable API access?' : 'Enable API access?'}
          subtitle={
            pendingConfirm.next === 'DISABLED'
              ? 'Every key is refused until access is enabled again. Open pay-ins keep their state.'
              : 'Active keys work again on the next request.'
          }
          confirmLabel={pendingConfirm.next === 'DISABLED' ? 'Disable' : 'Enable'}
          variant={pendingConfirm.next === 'DISABLED' ? 'danger' : 'primary'}
          loading={busy === 'confirm'}
          onConfirm={handleConfirm}
          onCancel={() => setPendingConfirm(null)}
        />
      ) : null}
    </>
  )
}
