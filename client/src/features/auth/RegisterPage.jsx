import { useState } from 'react'
import { Link } from 'react-router'
import { Button, FormField, Input } from '../../components/index.js'
import {
  FIELD_LIMITS,
  REGISTER_FIELD_ORDER,
  normalizeEmail,
  validateRegistration,
} from './authValidation.js'
import { AuthServiceError } from './mockAuth.js'
import { AuthLayout } from './components/AuthLayout.jsx'
import { useAuth } from './useAuth.js'

const FIELD_IDS = {
  firstName: 'register-first-name',
  lastName: 'register-last-name',
  email: 'register-email',
  phoneNumber: 'register-phone-number',
  password: 'register-password',
  confirmPassword: 'register-confirm-password',
}

const INITIAL_VALUES = {
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  password: '',
  confirmPassword: '',
}

export function RegisterPage() {
  const { register } = useAuth()
  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function validateField(name, nextValues) {
    return validateRegistration(nextValues)[name]
  }

  function handleChange(event) {
    const { name, value } = event.target
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    setStatus(null)

    const fieldsToRevalidate = [name]
    if (
      name === 'password' &&
      errors.confirmPassword &&
      nextValues.confirmPassword
    ) {
      fieldsToRevalidate.push('confirmPassword')
    }

    setErrors((current) => {
      let nextErrors = current
      for (const field of fieldsToRevalidate) {
        if (!current[field]) {
          continue
        }
        if (nextErrors === current) {
          nextErrors = { ...current }
        }
        const fieldError = validateField(field, nextValues)
        if (fieldError) {
          nextErrors[field] = fieldError
        } else {
          delete nextErrors[field]
        }
      }
      return nextErrors
    })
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

    const nextErrors = validateRegistration(values)
    setErrors(nextErrors)

    const firstInvalidField = REGISTER_FIELD_ORDER.find(
      (name) => nextErrors[name],
    )
    if (firstInvalidField) {
      setStatus(null)
      document.getElementById(FIELD_IDS[firstInvalidField])?.focus()
      return
    }

    setStatus(null)
    setIsSubmitting(true)

    try {
      const result = await register({
        ...values,
        email: normalizeEmail(values.email),
      })
      setStatus({
        type: 'success',
        message: `Mock account created for ${result.user.email}. It exists in memory only; use the login screen to test signing in.`,
      })
      setValues(INITIAL_VALUES)
    } catch (error) {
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
              : 'Unable to create the account. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="New account"
      title="Create your"
      titleAccent="account"
      description="Join M-Entry to discover events, manage your tickets, and access your account."
      footer={
        <p>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-(--color-brand-lime) underline-offset-4 hover:text-(--color-lime-hover)"
          >
            Sign in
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
            Accounts created here exist in memory only and are lost on reload.
            No backend session is created.
          </p>
        </div>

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

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id={FIELD_IDS.firstName}
            label="First name"
            error={errors.firstName}
            required
          >
            <Input
              id={FIELD_IDS.firstName}
              name="firstName"
              type="text"
              autoComplete="given-name"
              maxLength={FIELD_LIMITS.firstName}
              value={values.firstName}
              disabled={isSubmitting}
              error={Boolean(errors.firstName)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.lastName}
            label="Last name"
            error={errors.lastName}
            required
          >
            <Input
              id={FIELD_IDS.lastName}
              name="lastName"
              type="text"
              autoComplete="family-name"
              maxLength={FIELD_LIMITS.lastName}
              value={values.lastName}
              disabled={isSubmitting}
              error={Boolean(errors.lastName)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>
        </div>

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
            maxLength={FIELD_LIMITS.email}
            value={values.email}
            disabled={isSubmitting}
            error={Boolean(errors.email)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <FormField
          id={FIELD_IDS.phoneNumber}
          label="Phone number"
          helperText="Enter the number you use to receive event updates."
          error={errors.phoneNumber}
          required
        >
          <Input
            id={FIELD_IDS.phoneNumber}
            name="phoneNumber"
            type="tel"
            autoComplete="tel"
            placeholder="+254 700 000000"
            maxLength={FIELD_LIMITS.phoneNumber}
            value={values.phoneNumber}
            disabled={isSubmitting}
            error={Boolean(errors.phoneNumber)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <FormField
          id={FIELD_IDS.password}
          label="Password"
          helperText="Use a unique password you do not reuse on other accounts."
          error={errors.password}
          required
        >
          <Input
            id={FIELD_IDS.password}
            name="password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            disabled={isSubmitting}
            error={Boolean(errors.password)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <FormField
          id={FIELD_IDS.confirmPassword}
          label="Confirm password"
          error={errors.confirmPassword}
          required
        >
          <Input
            id={FIELD_IDS.confirmPassword}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            disabled={isSubmitting}
            error={Boolean(errors.confirmPassword)}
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
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  )
}
