'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import type { GatewayPayPageView, PayinPaymentMethod, PaymentMethod } from '@quickerpay/shared-types'
import { Clock, Paperclip, ShieldCheck, Lock, RefreshCw, Smartphone } from 'lucide-react'
import { PaymentMethodCard } from './PaymentMethodCard'
import { BrandLockup } from '@/components/brand/BrandLockup'
import { DocumentUpload } from '@/components/forms/DocumentUpload'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { OcrScanningLoader } from '@/components/pay/OcrScanningLoader'
import { CopyButton } from '@/components/ui/CopyButton'
import { ErrorAlert, PrimaryButton } from '@/components/ui/PageHeader'
import { MoneyDisplay } from '@/lib/money'
import { buildPayinUpiIntent } from '@/lib/payoutUpi'
import type { OcrReferenceKind } from '@/lib/pay/extract-reference-from-image'

const POLL_MS = 5_000
const REDIRECT_AFTER_MS = 5_000
const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_ACCEPT = 'image/png,image/jpeg,image/webp'
const QR_PX = 148
const UTR_PATTERN = /^\d{12}$/
const BANK_REF_PATTERN = /^\d{9,22}$/
const TXID_PATTERN = /^[a-fA-F0-9]{64}$/
/** Survives React Strict Mode remount so default UPI is POSTed once per token. */
const autoUpiStartedTokens = new Set<string>()

const SUBTITLE: Record<PayinPaymentMethod, string> = {
  UPI: 'Secure UPI payment',
  MANUAL_BANK: 'Secure bank transfer',
  USDT_TRC20: 'Secure USDT (TRC20) payment',
  PENDING_METHOD: 'Choose how to pay',
}

type LoadState = 'loading' | 'ready' | 'missing' | 'error'
type OcrStatus = 'idle' | 'scanning' | 'filled' | 'miss'

interface Envelope<T> {
  success: boolean
  data?: T
  message?: string
}

/** The pay page has no session, so it calls the public endpoint with plain fetch. */
async function fetchView(token: string): Promise<{ status: number; view: GatewayPayPageView | null; message: string | null }> {
  const response = await fetch(`/api/v1/gateway/pay/${encodeURIComponent(token)}`, { cache: 'no-store' })
  const body = (await response.json().catch(() => ({}))) as Envelope<GatewayPayPageView>
  return { status: response.status, view: body.data ?? null, message: body.message ?? null }
}

async function postForm(url: string, form: FormData): Promise<{ view: GatewayPayPageView | null; message: string | null }> {
  const response = await fetch(url, { method: 'POST', body: form })
  const body = (await response.json().catch(() => ({}))) as Envelope<GatewayPayPageView>
  if (!response.ok || !body.data) return { view: null, message: body.message ?? null }
  return { view: body.data, message: null }
}

async function postJson(url: string, payload: unknown): Promise<{ view: GatewayPayPageView | null; message: string | null }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = (await response.json().catch(() => ({}))) as Envelope<GatewayPayPageView>
  if (!response.ok || !body.data) return { view: null, message: body.message ?? null }
  return { view: body.data, message: null }
}

function remainingLabel(expiresAt: string | null, now: number): string | null {
  if (!expiresAt) return null
  const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000))
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function useQr(value: string | null): string | null {
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    if (!value) {
      setQr(null)
      return
    }
    let cancelled = false
    void QRCode.toDataURL(value, { width: QR_PX, margin: 1, errorCorrectionLevel: 'M' }).then(
      (url) => {
        if (!cancelled) setQr(url)
      },
      () => {
        if (!cancelled) setQr(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [value])
  return qr
}

function QrImage({ qr, alt }: { qr: string | null; alt: string }) {
  return qr ? (
    <img src={qr} alt={alt} className="h-[148px] w-[148px]" />
  ) : (
    <div className="flex h-[148px] w-[148px] items-center justify-center text-xs" style={{ color: 'var(--qp-text-muted)' }}>
      Generating QR…
    </div>
  )
}

function SubmitSuccess({
  animate,
  secondsLeft,
  returnUrl,
}: {
  animate: boolean
  secondsLeft: number | null
  returnUrl: string | null
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <style>{`
        .pay-success-circle { stroke-dasharray: 166; stroke-dashoffset: 166; animation: pay-circle 0.6s ease-in-out forwards; }
        .pay-success-check { stroke-dasharray: 48; stroke-dashoffset: 48; animation: pay-check 0.4s 0.55s ease-in-out forwards; }
        .pay-success-copy { opacity: 0; animation: pay-fade 0.35s 0.95s ease-out forwards; }
        @keyframes pay-circle { to { stroke-dashoffset: 0; } }
        @keyframes pay-check { to { stroke-dashoffset: 0; } }
        @keyframes pay-fade { to { opacity: 1; } }
      `}</style>
      <svg viewBox="0 0 52 52" className="h-20 w-20" aria-hidden="true">
        <circle
          className={animate ? 'pay-success-circle' : undefined}
          cx="26"
          cy="26"
          r="24"
          fill="none"
          stroke="var(--qp-success)"
          strokeWidth="2"
          strokeDashoffset={animate ? undefined : 0}
        />
        <path
          className={animate ? 'pay-success-check' : undefined}
          fill="none"
          stroke="var(--qp-success)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14 27l8 8 16-16"
          strokeDashoffset={animate ? undefined : 0}
        />
      </svg>
      <div className={animate ? 'pay-success-copy flex flex-col items-center gap-3' : 'flex flex-col items-center gap-3'}>
        <p className="text-lg font-bold text-qp-ink">Payment submitted successfully</p>
        {secondsLeft !== null ? (
          <p className="text-sm text-qp-subtle">
            Redirecting in <span className="tabular-nums font-semibold">{secondsLeft}</span> seconds
          </p>
        ) : null}
        {returnUrl ? <PrimaryButton href={returnUrl}>Return to merchant</PrimaryButton> : null}
      </div>
    </div>
  )
}

function DetailRow({ label, value, copyLabel }: { label: string; value: string | null | undefined; copyLabel: string }) {
  if (!value) return null
  return (
    <div className="flex items-center justify-between gap-3 border-b py-1.5 last:border-b-0" style={{ borderColor: 'var(--qp-border)' }}>
      <div className="min-w-0">
        <p className="text-xs" style={{ color: 'var(--qp-text-muted)' }}>
          {label}
        </p>
        <p className="break-all font-mono text-sm font-medium" style={{ color: 'var(--qp-text-primary)' }}>
          {value}
        </p>
      </div>
      <CopyButton value={value} label={copyLabel} />
    </div>
  )
}

/** Optional screenshot: one-line until expanded so Submit stays above the fold. */
function OptionalProofAttach({
  proof,
  onChange,
  expanded,
  onExpand,
  disabled = false,
}: {
  proof: File | null
  onChange: (file: File | null) => void
  expanded: boolean
  onExpand: () => void
  disabled?: boolean
}) {
  const showUpload = expanded || proof !== null
  if (!showUpload) {
    return (
      <button
        type="button"
        onClick={onExpand}
        disabled={disabled}
        className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-xs font-medium text-qp-subtle hover:text-qp-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Attach screenshot (optional)
      </button>
    )
  }
  return (
    <DocumentUpload
      value={proof}
      onChange={onChange}
      accept={PROOF_ACCEPT}
      maxBytes={PROOF_MAX_BYTES}
      disabled={disabled}
      aria-label="Payment screenshot"
    />
  )
}

export function HostedPayPage({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>('loading')
  const [view, setView] = useState<GatewayPayPageView | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [reference, setReference] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const [proofOpen, setProofOpen] = useState(false)
  const [ocrStatus, setOcrStatus] = useState<OcrStatus>('idle')
  const ocrSeqRef = useRef(0)
  const [submitting, setSubmitting] = useState(false)
  const [loadingMethod, setLoadingMethod] = useState<PaymentMethod | null>(null)
  const [changingQr, setChangingQr] = useState(false)
  const [autoSelectingUpi, setAutoSelectingUpi] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [celebrateFrom, setCelebrateFrom] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await fetchView(token)
      if (result.status === 404) {
        setState('missing')
        return
      }
      if (!result.view) {
        setState('error')
        return
      }
      setView(result.view)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [token])

  const isTerminal = view?.status === 'COMPLETED' || view?.status === 'REJECTED'
  const submitted = Boolean(view?.utr_submitted) && !isTerminal
  const method: PayinPaymentMethod = view?.payment_method ?? 'PENDING_METHOD'
  const redirectSecondsLeft =
    celebrateFrom === null || !view?.return_url
      ? null
      : Math.min(
          REDIRECT_AFTER_MS / 1000,
          Math.max(0, Math.ceil((REDIRECT_AFTER_MS - Math.max(0, now - celebrateFrom)) / 1000)),
        )
  const awaitingMethod = method === 'PENDING_METHOD'
  const availableMethods = view?.available_methods ?? []
  const switchableMethods = availableMethods.filter((item) => item.payment_method !== method)
  const canSwitchMethod = !awaitingMethod && !submitted && !isTerminal && switchableMethods.length > 0

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (state !== 'ready' || isTerminal) return
    const poll = window.setInterval(() => void load(), POLL_MS)
    const tick = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => {
      window.clearInterval(poll)
      window.clearInterval(tick)
    }
  }, [isTerminal, load, state])

  useEffect(() => {
    const returnUrl = view?.return_url
    if (celebrateFrom === null || !returnUrl) return
    const wait = Math.max(0, REDIRECT_AFTER_MS - (Date.now() - celebrateFrom))
    const timer = window.setTimeout(() => window.location.assign(returnUrl), wait)
    return () => window.clearTimeout(timer)
  }, [celebrateFrom, view?.return_url])

  const upiIntent = useMemo(
    () =>
      view && method === 'UPI'
        ? buildPayinUpiIntent({
            upi: view.upi,
            payeeName: view.payee_name,
            amountMinor: view.amount_minor,
            note: view.transaction_number,
          })
        : null,
    [method, view],
  )
  const usdtAddress = method === 'USDT_TRC20' ? (view?.pay_instructions.address ?? null) : null
  const qr = useQr(upiIntent ?? usdtAddress)

  const submit = async (send: () => Promise<{ view: GatewayPayPageView | null; message: string | null }>, fallback: string) => {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const result = await send()
      if (!result.view) {
        setSubmitError(result.message ?? fallback)
        return
      }
      setView(result.view)
      if (result.view.utr_submitted) setCelebrateFrom((current) => current ?? Date.now())
      setProof(null)
      setProofOpen(false)
      setOcrStatus('idle')
      ocrSeqRef.current += 1
    } catch {
      setSubmitError('Network error. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const selectMethod = async (paymentMethod: PaymentMethod) => {
    setLoadingMethod(paymentMethod)
    await submit(
      () =>
        postJson(`/api/v1/gateway/pay/${encodeURIComponent(token)}/method`, {
          payment_method: paymentMethod,
        }),
      'Could not select this payment method. Try another or retry shortly.',
    )
    setLoadingMethod(null)
  }

  const changeQr = async () => {
    setChangingQr(true)
    setSubmitError(null)
    try {
      const result = await postJson(`/api/v1/gateway/pay/${encodeURIComponent(token)}/change-qr`, {})
      if (!result.view) {
        setSubmitError(
          result.message ?? 'No other QR is available right now. Retry shortly or keep the current QR.',
        )
        // Refresh remaining so the button hides after a 409 max-twice.
        await load()
        return
      }
      setView(result.view)
    } catch {
      setSubmitError('Network error. Try again.')
    } finally {
      setChangingQr(false)
    }
  }

  const hasUpiAvailable = availableMethods.some((item) => item.payment_method === 'UPI')

  useEffect(() => {
    if (state !== 'ready' || method !== 'PENDING_METHOD' || !hasUpiAvailable) return
    if (autoUpiStartedTokens.has(token)) return
    autoUpiStartedTokens.add(token)
    setAutoSelectingUpi(true)
    setLoadingMethod('UPI')
    setSubmitting(true)
    setSubmitError(null)
    void (async () => {
      try {
        const result = await postJson(`/api/v1/gateway/pay/${encodeURIComponent(token)}/method`, {
          payment_method: 'UPI',
        })
        if (!result.view) {
          autoUpiStartedTokens.delete(token)
          setSubmitError(result.message ?? 'Could not select UPI. Choose another method or retry.')
          return
        }
        setView(result.view)
      } catch {
        autoUpiStartedTokens.delete(token)
        setSubmitError('Network error. Try again.')
      } finally {
        setSubmitting(false)
        setLoadingMethod(null)
        setAutoSelectingUpi(false)
      }
    })()
  }, [state, token, method, hasUpiAvailable])

  const handleReference = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = reference.trim()
    const referenceOk =
      method === 'USDT_TRC20'
        ? TXID_PATTERN.test(value)
        : method === 'MANUAL_BANK'
          ? BANK_REF_PATTERN.test(value)
          : UTR_PATTERN.test(value)
    if (!referenceOk) {
      setSubmitError(
        method === 'USDT_TRC20'
          ? 'Enter the 64 character transaction hash (TxID) from your wallet'
          : method === 'MANUAL_BANK'
            ? 'Enter the 9 to 22 digit reference from your bank transfer'
            : 'Enter the 12 digit UTR / reference number from your UPI app',
      )
      return
    }
    const form = new FormData()
    form.set('reference_number', value)
    if (proof) form.set('image', proof)
    await submit(
      () => postForm(`/api/v1/gateway/pay/${encodeURIComponent(token)}/utr`, form),
      'Could not submit the reference. Try again.',
    )
  }

  const handleProofChange = useCallback(
    (file: File | null) => {
      setProof(file)
      ocrSeqRef.current += 1
      const seq = ocrSeqRef.current
      if (!file) {
        setOcrStatus('idle')
        return
      }
      const ocrKind: OcrReferenceKind | null =
        method === 'UPI' || method === 'MANUAL_BANK' ? method : null
      if (!ocrKind) {
        setOcrStatus('idle')
        return
      }
      setOcrStatus('scanning')
      void (async () => {
        const started = Date.now()
        const { extractReferenceFromImage } = await import('@/lib/pay/extract-reference-from-image')
        const digits = await extractReferenceFromImage(file, ocrKind)
        // Keep the animated loader visible long enough to read (fast OCR still flashes otherwise).
        const remain = 700 - (Date.now() - started)
        if (remain > 0) await new Promise((resolve) => window.setTimeout(resolve, remain))
        if (seq !== ocrSeqRef.current) return
        if (digits) {
          setReference(digits)
          setOcrStatus('filled')
          setSubmitError(null)
        } else {
          setOcrStatus('miss')
        }
      })()
    },
    [method],
  )

  const ocrScanning = ocrStatus === 'scanning'
  const ocrResultHint =
    ocrStatus === 'filled'
      ? 'UTR filled from screenshot — edit if needed'
      : ocrStatus === 'miss'
        ? 'Could not read UTR — type it manually'
        : null

  const remaining = view && !isTerminal ? remainingLabel(view.expires_at, now) : null
  const expired = remaining === '00:00'
  const isUrgent = view?.expires_at ? Math.max(0, Math.floor((new Date(view.expires_at).getTime() - now) / 1000)) <= 120 : false
  const instructions = view?.pay_instructions ?? {}

  const proofAttach = (
    <OptionalProofAttach
      proof={proof}
      onChange={handleProofChange}
      expanded={proofOpen}
      onExpand={() => setProofOpen(true)}
      disabled={ocrScanning}
    />
  )

  const ocrFeedback = ocrScanning ? (
    <OcrScanningLoader />
  ) : ocrResultHint ? (
    <p
      className={`-mt-1 text-[11px] font-medium ${
        ocrStatus === 'miss' ? 'text-qp-warning' : 'text-qp-success'
      }`}
      aria-live="polite"
    >
      {ocrResultHint}
    </p>
  ) : null

  return (
    <main className="min-h-screen flex items-start sm:items-center justify-center p-2 sm:p-6 py-2 sm:py-6 bg-qp-muted bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]">
      <div className="w-full max-w-[460px] rounded-2xl sm:rounded-3xl border border-qp-border bg-qp-card shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden transition-all">
        {/* Top Header Bar */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-qp-border flex items-center justify-between bg-qp-card">
          <BrandLockup size="sm" tone="light" subtitle={SUBTITLE[method]} />
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-qp-success-bg text-qp-success border border-[var(--qp-success-border)] text-[11px] font-semibold tracking-tight shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-qp-success shrink-0" />
            <span>100% Secure</span>
          </div>
        </div>

        {state === 'loading' ? (
          <div className="py-16 text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-qp-primary border-r-transparent align-[-0.125em]" />
            <p className="mt-3 text-sm text-qp-subtle font-medium">Loading checkout details…</p>
          </div>
        ) : null}

        {state === 'missing' ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-qp-muted text-qp-subtle mx-auto flex items-center justify-center mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-qp-ink">Payment link not found</p>
            <p className="mt-1 text-sm text-qp-subtle">
              Check the link or restart checkout from the merchant.
            </p>
          </div>
        ) : null}

        {state === 'error' ? (
          <div className="p-6">
            <ErrorAlert message="Could not load this payment. Check your internet connection and retry." />
            <div className="mt-4 flex justify-center">
              <PrimaryButton onClick={() => void load()}>Retry</PrimaryButton>
            </div>
          </div>
        ) : null}

        {state === 'ready' && view ? (
          <>
            {/* Amount Banner */}
            <div className="bg-qp-muted px-4 sm:px-6 py-3 border-b border-qp-border text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-qp-subtle">
                Amount to Pay
              </p>
              <p className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-qp-ink">
                <MoneyDisplay amountMinor={view.amount_minor} />
              </p>
              <div className="mt-1.5 flex items-center justify-center gap-2">
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-qp-card border border-qp-border text-qp-ink-2 shadow-2xs">
                  {view.transaction_number}
                </span>
                <CopyButton value={view.transaction_number} label="Copy TXN ID" />
              </div>

              {!isTerminal && !submitted && remaining ? (
                <div className="mt-2 flex items-center justify-center">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      isUrgent
                        ? 'bg-qp-warning-bg text-qp-warning border border-[var(--qp-warning-border)] animate-pulse'
                        : 'bg-qp-card text-qp-ink-2 border border-qp-border shadow-2xs'
                    }`}
                  >
                    <Clock className={`w-3.5 h-3.5 ${isUrgent ? 'text-qp-warning' : 'text-qp-subtle'}`} />
                    <span>
                      Pay within <span className="tabular-nums font-bold">{remaining}</span>
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Main Interactive Content */}
            <div className="p-3 flex flex-col gap-2.5">
              {view.status === 'COMPLETED' ? (
                <div className="py-2 text-center">
                  <ErrorAlert type="success" message="Payment received successfully. Thank you!" />
                </div>
              ) : null}

              {view.status === 'REJECTED' ? (
                <div className="py-2 text-center">
                  <ErrorAlert message="This payment was not completed. Start a new payment from the merchant." />
                </div>
              ) : null}

              {!isTerminal && expired ? (
                <ErrorAlert message="This payment link has expired. Do not send payment; restart checkout from the merchant." />
              ) : null}

              {!isTerminal && !expired && submitted ? (
                <SubmitSuccess
                  animate={celebrateFrom !== null}
                  secondsLeft={redirectSecondsLeft}
                  returnUrl={view.return_url}
                />
              ) : null}

              {!isTerminal && !expired && !submitted ? (
                <>
                  {/* Stage 1: Method Picker (only when UPI is not allocatable; otherwise auto-select UPI) */}
                  {awaitingMethod ? (
                    autoSelectingUpi || loadingMethod === 'UPI' ? (
                      <div className="py-10 text-center">
                        <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-qp-primary border-r-transparent align-[-0.125em]" />
                        <p className="mt-3 text-sm text-qp-subtle font-medium">Preparing UPI payment…</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <div className="text-left">
                          <h2 className="text-sm sm:text-base font-bold text-qp-ink">
                            Select Payment Option
                          </h2>
                          <p className="text-xs text-qp-subtle mt-0.5">
                            Choose your preferred payment mode to complete checkout
                          </p>
                        </div>

                        {submitError ? <ErrorAlert message={submitError} /> : null}

                        {availableMethods.length === 0 ? (
                          <ErrorAlert message="No payment methods are available for this amount right now. Start a new payment from the merchant." />
                        ) : (
                          <div className="flex flex-col gap-2.5">
                            {availableMethods.map((item) => (
                              <PaymentMethodCard
                                key={item.payment_method}
                                method={item.payment_method}
                                label={item.label}
                                isLoading={loadingMethod === item.payment_method}
                                disabled={submitting}
                                onClick={() => void selectMethod(item.payment_method)}
                              />
                            ))}
                          </div>
                        )}

                        <div className="mt-1 pt-2.5 border-t border-qp-border flex items-center justify-center gap-1.5 text-center">
                          <Lock className="w-3.5 h-3.5 text-qp-subtle shrink-0" />
                          <p className="text-[11px] text-qp-subtle font-medium">
                            256-Bit SSL Encrypted • Instant Verification
                          </p>
                        </div>
                      </div>
                    )
                  ) : null}

                  {/* Stage 2: UPI Payment */}
                  {!awaitingMethod && method === 'UPI' ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-full bg-qp-muted border border-qp-border rounded-xl p-2.5 flex flex-col items-center gap-2">
                        <div className="bg-qp-card p-1.5 rounded-lg border border-qp-border shadow-xs">
                          <QrImage qr={qr} alt={`UPI QR for ${view.upi ?? ''}`} />
                        </div>
                        <div className="flex max-w-full items-center gap-2 px-2.5 py-1 rounded-lg bg-qp-card border border-qp-border">
                          <span className="truncate text-xs sm:text-sm font-semibold text-qp-ink">
                            {view.upi}
                          </span>
                          <CopyButton value={view.upi} label="Copy UPI ID" />
                        </div>
                        {(view.qr_changes_remaining ?? 0) > 0 ? (
                          <button
                            type="button"
                            disabled={submitting || changingQr || Boolean(loadingMethod)}
                            onClick={() => void changeQr()}
                            className="mt-0.5 flex w-full items-center justify-center gap-2 rounded-xl border border-qp-border-dark bg-qp-primary-light px-3 py-2 text-sm font-semibold text-qp-primary shadow-2xs transition-colors hover:bg-qp-primary-light disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <RefreshCw className={`h-4 w-4 shrink-0 ${changingQr ? 'animate-spin' : ''}`} aria-hidden />
                            {changingQr
                              ? 'Finding another QR…'
                              : view.qr_changes_remaining === 1
                                ? 'Change QR (1 left)'
                                : 'Change QR'}
                          </button>
                        ) : null}
                      </div>

                      {upiIntent ? (
                        <a
                          href={upiIntent}
                          className="w-full py-2.5 px-4 rounded-xl bg-qp-primary hover:bg-qp-primary-hover active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all sm:hidden"
                        >
                          <Smartphone className="w-4 h-4" />
                          <span>Open in UPI App</span>
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Stage 2: Manual Bank Transfer */}
                  {!awaitingMethod && method === 'MANUAL_BANK' ? (
                    <div>
                      <p className="mb-1.5 text-xs text-qp-subtle font-medium">
                        Transfer the exact amount via IMPS, NEFT or RTGS:
                      </p>
                      <div className="rounded-xl border border-qp-border bg-qp-muted px-3 divide-y divide-qp-border">
                        <DetailRow label="Account holder" value={instructions.account_holder_name} copyLabel="Copy account holder" />
                        <DetailRow label="Account number" value={instructions.account_number} copyLabel="Copy account number" />
                        <DetailRow label="IFSC Code" value={instructions.ifsc} copyLabel="Copy IFSC" />
                        <DetailRow label="Bank Name" value={instructions.bank_name} copyLabel="Copy bank name" />
                      </div>
                    </div>
                  ) : null}

                  {/* Stage 2: USDT TRC20 */}
                  {!awaitingMethod && method === 'USDT_TRC20' ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="bg-qp-card p-1.5 rounded-lg border border-qp-border shadow-xs">
                        <QrImage qr={qr} alt="USDT TRC20 deposit address QR" />
                      </div>
                      <div className="w-full rounded-xl border border-qp-border bg-qp-muted px-3 divide-y divide-qp-border">
                        <DetailRow label="USDT address (TRC20)" value={instructions.address} copyLabel="Copy USDT address" />
                        <DetailRow label="Deposit reference" value={instructions.deposit_ref} copyLabel="Copy deposit reference" />
                      </div>
                      <p className="text-xs text-qp-warning bg-qp-warning-bg border border-[var(--qp-warning-border)] rounded-lg px-2.5 py-1.5 text-center">
                        Send USDT on TRON (TRC20) only. Other networks cannot be recovered.
                      </p>
                    </div>
                  ) : null}

                  {!awaitingMethod ? (
                    <form className="mt-0.5 flex flex-col gap-2" onSubmit={(event) => void handleReference(event)}>
                      {method === 'USDT_TRC20' ? (
                        <>
                          <FormField label="Transaction hash (TxID)" required htmlFor="pay-txid" error={submitError}>
                            <Input
                              id="pay-txid"
                              autoComplete="off"
                              spellCheck={false}
                              maxLength={64}
                              placeholder="64 character TxID from your wallet"
                              value={reference}
                              onChange={(event) => setReference(event.target.value.replace(/[^a-fA-F0-9]/g, ''))}
                              aria-label="USDT transaction hash"
                            />
                          </FormField>
                          <PrimaryButton type="submit" loading={submitting} disabled={submitting || Boolean(loadingMethod)}>
                            Submit TxID
                          </PrimaryButton>
                          {proofAttach}
                        </>
                      ) : method === 'MANUAL_BANK' ? (
                        <>
                          <FormField label="UTR / reference" required htmlFor="pay-bank-utr" error={submitError}>
                            <Input
                              id="pay-bank-utr"
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={22}
                              placeholder="9 to 22 digits from bank transfer"
                              value={reference}
                              disabled={ocrScanning}
                              onChange={(event) => {
                                setReference(event.target.value.replace(/\D/g, ''))
                                if (ocrStatus === 'filled' || ocrStatus === 'miss') setOcrStatus('idle')
                              }}
                              aria-label="UTR reference number"
                            />
                          </FormField>
                          {ocrFeedback}
                          <PrimaryButton
                            type="submit"
                            loading={submitting}
                            disabled={submitting || ocrScanning || Boolean(loadingMethod)}
                          >
                            Submit UTR
                          </PrimaryButton>
                          {proofAttach}
                        </>
                      ) : (
                        <>
                          <FormField label="12-digit UTR" required htmlFor="pay-utr" error={submitError}>
                            <Input
                              id="pay-utr"
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={12}
                              placeholder="e.g. 429381029482"
                              value={reference}
                              disabled={ocrScanning}
                              onChange={(event) => {
                                setReference(event.target.value.replace(/\D/g, ''))
                                if (ocrStatus === 'filled' || ocrStatus === 'miss') setOcrStatus('idle')
                              }}
                              aria-label="UTR reference number"
                            />
                          </FormField>
                          {ocrFeedback}
                          <PrimaryButton
                            type="submit"
                            loading={submitting}
                            disabled={submitting || ocrScanning || Boolean(loadingMethod)}
                          >
                            Submit UTR
                          </PrimaryButton>
                          {proofAttach}
                        </>
                      )}
                    </form>
                  ) : null}

                  {canSwitchMethod ? (
                    <div className="mt-1 border-t border-qp-border pt-2.5">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-qp-subtle">
                        Change payment method
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {switchableMethods.map((item) => (
                          <button
                            key={item.payment_method}
                            type="button"
                            disabled={submitting || Boolean(loadingMethod)}
                            onClick={() => void selectMethod(item.payment_method)}
                            className="rounded-lg border border-qp-border bg-qp-card px-2.5 py-1.5 text-xs font-semibold text-qp-ink-2 shadow-2xs transition-colors hover:border-qp-border-dark hover:bg-qp-muted disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {loadingMethod === item.payment_method ? 'Switching…' : item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </main>
  )
}
