import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button, FormField, Input } from '../../components/index.js'
import {
  LOGIN_FIELD_ORDER,
  normalizeEmail,
  validateLogin,
} from './authValidation.js'
import { AuthRequestSupersededError } from './authContext.js'
import { AuthServiceError, DEMO_ACCOUNTS } from './mockAuth.js'
import { AuthLayout } from './components/AuthLayout.jsx'
import { useAuth } from './useAuth.js'

const FIELD_IDS = {
  email: 'login-email',
  password: 'login-password',
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, sessionNotice, clearSessionNotice } = useAuth()
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function validateField(name, nextValues) {
    return validateLogin(nextValues)[name]
  }

  function handleChange(event) {
    const { name, value } = event.target
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    setStatus(null)
    clearSessionNotice()

    if (errors[name]) {
      const fieldError = validateField(name, nextValues)
      setErrors((current) => {
        const nextErrors = { ...current }
        if (fieldError) {
          nextErrors[name] = fieldError
        } else {
          delete nextErrors[name]
        }
        return nextErrors
      })
    }
  }

  function fillDemoAccount(account) {
    setValues({ email: account.email, password: account.password })
    setErrors({})
    setStatus(null)
    clearSessionNotice()
  }

  function handleBlur(event) {
    const { name } = event.target
    const fieldError = validateField(name, values)
    setErrors((current) => {
      const nextErrors = { ...current }
      if (fieldError) {
        nextErrors[name] = fieldError
      } else {
        delete nextErrors[name]
      }
      return nextErrors
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    const nextErrors = validateLogin(values)
    setErrors(nextErrors)

    const firstInvalidField = LOGIN_FIELD_ORDER.find(
      (name) => nextErrors[name],
    )
    if (firstInvalidField) {
      setStatus(null)
      document.getElementById(FIELD_IDS[firstInvalidField])?.focus()
      return
    }

    setStatus(null)
    clearSessionNotice()
    setIsSubmitting(true)

    try {
      await login({
        email: normalizeEmail(values.email),
        password: values.password,
      })
      const from = location.state?.from
      const fromPath = from?.pathname
      const destination =
        typeof fromPath === 'string' &&
        fromPath.startsWith('/') &&
        !fromPath.startsWith('//')
          ? `${fromPath}${from.search ?? ''}${from.hash ?? ''}`
          : '/app'
      navigate(destination, { replace: true })
    } catch (error) {
      if (error instanceof AuthRequestSupersededError) {
        return
      }
      if (error instanceof AuthServiceError && error.field) {
        setErrors((current) => ({
          ...current,
          [error.field]: error.message,
        }))
        document.getElementById(FIELD_IDS[error.field])?.focus()
      } else {
        setStatus({
          type: 'error',
          message:
            error instanceof AuthServiceError
              ? error.message
              : 'Unable to sign in. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Account access"
      title="Welcome"
      titleAccent="back"
      description="Sign in to manage your events, tickets, and check-in access."
      footer={
        <p>
          New to M-Entry?{' '}
          <Link
            to="/register"
            className="font-semibold text-(--color-brand-lime) underline-offset-4 hover:text-(--color-lime-hover)"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div
          role="note"
          className="rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) px-4 py-3 text-sm text-(--color-cobalt-badge-text)"
        >
          <p className="font-semibold">Mock authentication is active</p>
          <p className="mt-1">
            Choose a demo account below to fill the form. The mock session is
            held in memory only, clears on reload, and nothing is stored in the
            browser.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.key}
                type="button"
                onClick={() => fillDemoAccount(account)}
                disabled={isSubmitting}
                className="rounded-(--radius-md) border border-(--color-brand-cobalt) bg-(--color-surface-raised)/60 px-3 py-2 text-left transition-colors duration-(--duration-fast) hover:bg-(--color-surface-raised) disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="block text-xs font-semibold uppercase tracking-wide text-(--color-brand-lime)">
                  {account.label}
                </span>
                <span className="block break-all text-sm text-(--color-text-primary)">
                  {account.email}
                </span>
              </button>
            ))}
          </div>
        </div>

        {sessionNotice && (
          <p
            role={sessionNotice.type === 'error' ? 'alert' : 'status'}
            className={[
              'rounded-(--radius-md) border px-4 py-3 text-sm',
              sessionNotice.type === 'error'
                ? 'border-(--color-danger) bg-(--color-danger-badge-bg) text-(--color-danger-badge-text)'
                : 'border-(--color-brand-cobalt) bg-(--color-cobalt-badge-bg) text-(--color-cobalt-badge-text)',
            ].join(' ')}
          >
            {sessionNotice.message}
          </p>
        )}

        {status && (
          <p
            role={status.type === 'error' ? 'alert' : 'status'}
            className={[
              'rounded-(--radius-md) border px-4 py-3 text-sm',
              status.type === 'success'
                ? 'border-(--color-success) bg-(--color-success)/15 text-(--color-success)'
                : 'border-(--color-danger) bg-(--color-danger-badge-bg) text-(--color-danger-badge-text)',
            ].join(' ')}
          >
            {status.message}
          </p>
        )}

        <FormField
          id={FIELD_IDS.email}
          label="Email address"
          error={errors.email}
          required
        >
          <Input
            id={FIELD_IDS.email}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={255}
            value={values.email}
            disabled={isSubmitting}
            error={Boolean(errors.email)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <FormField
          id={FIELD_IDS.password}
          label="Password"
          error={errors.password}
          required
        >
          <Input
            id={FIELD_IDS.password}
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            disabled={isSubmitting}
            error={Boolean(errors.password)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <Button
          type="submit"
          size="lg"
          className="mt-1 w-full"
          loading={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  )
}
