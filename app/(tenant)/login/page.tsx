'use client'

import { useRouter } from 'next/navigation'
import { AuthError, AuthShell, AuthSubmit } from '@/components/auth/AuthShell'
import { FormField } from '@/components/forms/FormField'
import { Input } from '@/components/forms/Input'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { useEffect, useState } from 'react'
import { ApiClientError, resetRedirectingFlag } from '@/lib/api'
import { useSession } from '@/lib/session'

export default function LoginPage() {
  const router = useRouter()
  const { login, user, ready } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [totp, setTotp] = useState('')
  const [needsTotp, setNeedsTotp] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Clear any module-level redirect guard so login POST is not silenced
  useEffect(() => {
    resetRedirectingFlag()
  }, [])

  useEffect(() => {
    if (!ready || !user) return
    router.replace(user.require_password_change ? '/profile' : '/dashboard')
  }, [ready, user, router])

  const handleSubmit = async () => {
    setError(null)
    setLoading(true)
    try {
      const outcome = await login({
        username,
        password,
        ...(needsTotp && totp ? { totp } : {}),
      })
      if (outcome === 'two_fa_required') {
        setNeedsTotp(true)
        return
      }
      router.replace(outcome.user.require_password_change ? '/profile' : '/dashboard')
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  if (!ready || user) return null

  return (
    <AuthShell
      title={needsTotp ? 'Authenticator' : 'Sign in'}
      subtitle={
        needsTotp
          ? 'Enter the 6-digit code from your authenticator app.'
          : 'Enter your credentials to access your account.'
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        {!needsTotp ? (
          <>
            <FormField label="Username" htmlFor="username">
              <Input
                id="username"
                autoComplete="username"
                placeholder="Enter username"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={loading}
                className="h-12"
              />
            </FormField>

            <FormField label="Password" htmlFor="password">
              <PasswordInput
                id="password"
                autoComplete="current-password"
                placeholder="Enter password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
                className="h-12"
              />
            </FormField>
          </>
        ) : (
          <FormField label="Authenticator code" htmlFor="totp">
            <Input
              id="totp"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="000000"
              autoFocus
              required
              value={totp}
              onChange={(event) => setTotp(event.target.value)}
              disabled={loading}
              className="h-12 text-center text-lg tracking-[0.4em]"
            />
          </FormField>
        )}

        <AuthError message={error} />

        <AuthSubmit loading={loading}>
          {loading ? 'Signing in…' : needsTotp ? 'Verify & sign in' : 'Sign in'}
        </AuthSubmit>
      </form>
    </AuthShell>
  )
}
