'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { apiRequest, ApiClientError } from '@/lib/api'
import { AuthError, AuthShell, AuthSubmit } from '@/components/auth/AuthShell'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { PasswordInput } from '@/components/forms/PasswordInput'

export default function PlatformLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('owner@quickerpay.local')
  const [password, setPassword] = useState('')
  const [totp, setTotp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setError(null)
    setLoading(true)
    try {
      await apiRequest('/api/v1/platform/auth/login', {
        method: 'POST',
        body: { email, password, totp },
      })
      router.replace('/platform/tenants')
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Sign-in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Platform owner console." brandSubtitle="Platform">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        <FormField label="Email" htmlFor="platform-email">
          <Input
            id="platform-email"
            autoComplete="username"
            className="h-12"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={loading}
            required
          />
        </FormField>
        <FormField label="Password" htmlFor="platform-password">
          <PasswordInput
            id="platform-password"
            autoComplete="current-password"
            placeholder="Enter password"
            className="h-12"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={loading}
            required
          />
        </FormField>
        <FormField label="Authenticator code" htmlFor="platform-totp">
          <Input
            id="platform-totp"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            className="h-12 tracking-[0.3em]"
            value={totp}
            onChange={(event) => setTotp(event.target.value)}
            disabled={loading}
            required
          />
        </FormField>
        <AuthError message={error} />
        <AuthSubmit loading={loading}>{loading ? 'Signing in…' : 'Sign in'}</AuthSubmit>
      </form>
    </AuthShell>
  )
}
