import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FIELD_LIMITS,
  normalizeEmail,
  validateLogin,
  validateRegistration,
} from './authValidation.js'

const VALID_REGISTRATION = {
  firstName: 'Amina',
  lastName: 'Otieno',
  email: 'amina@example.com',
  phoneNumber: '+254700000000',
  password: 'correct horse battery staple',
  confirmPassword: 'correct horse battery staple',
}

test('validateLogin requires email and password', () => {
  assert.deepEqual(validateLogin({}), {
    email: 'Enter your email address.',
    password: 'Enter your password.',
  })
})

test('validateLogin rejects invalid email formats', () => {
  assert.deepEqual(
    validateLogin({ email: 'not-an-email', password: 'secret' }),
    { email: 'Enter a valid email address.' },
  )
})

test('validateLogin accepts valid email and password', () => {
  assert.deepEqual(
    validateLogin({ email: ' user@example.com ', password: 'secret' }),
    {},
  )
})

test('validateLogin enforces the email column limit', () => {
  const longEmail = `${'a'.repeat(FIELD_LIMITS.email)}@example.com`
  assert.deepEqual(validateLogin({ email: longEmail, password: 'secret' }), {
    email: `Email address must be ${FIELD_LIMITS.email} characters or fewer.`,
  })
})

test('validateRegistration requires every supported field', () => {
  assert.deepEqual(validateRegistration({}), {
    firstName: 'Enter your first name.',
    lastName: 'Enter your last name.',
    email: 'Enter your email address.',
    phoneNumber: 'Enter your phone number.',
    password: 'Enter a password.',
    confirmPassword: 'Confirm your password.',
  })
})

test('validateRegistration enforces model column limits', () => {
  const errors = validateRegistration({
    firstName: 'a'.repeat(FIELD_LIMITS.firstName + 1),
    lastName: 'b'.repeat(FIELD_LIMITS.lastName + 1),
    email: 'valid@example.com',
    phoneNumber: '1'.repeat(FIELD_LIMITS.phoneNumber + 1),
    password: 'secret',
    confirmPassword: 'secret',
  })

  assert.deepEqual(errors, {
    firstName: `First name must be ${FIELD_LIMITS.firstName} characters or fewer.`,
    lastName: `Last name must be ${FIELD_LIMITS.lastName} characters or fewer.`,
    phoneNumber: `Phone number must be ${FIELD_LIMITS.phoneNumber} characters or fewer.`,
  })
})

test('validateRegistration accepts phone numbers without imposing an unverified format', () => {
  assert.deepEqual(
    validateRegistration({
      ...VALID_REGISTRATION,
      phoneNumber: '0700 000 000',
    }),
    {},
  )
})

test('validateRegistration requires matching password confirmation', () => {
  assert.deepEqual(
    validateRegistration({
      ...VALID_REGISTRATION,
      confirmPassword: 'different password',
    }),
    { confirmPassword: 'Passwords do not match.' },
  )
})

test('validateRegistration accepts valid values and treats whitespace-only names as empty', () => {
  assert.deepEqual(validateRegistration(VALID_REGISTRATION), {})
  assert.deepEqual(
    validateRegistration({ ...VALID_REGISTRATION, firstName: '   ' }),
    { firstName: 'Enter your first name.' },
  )
})

test('normalizeEmail trims and lowercases', () => {
  assert.equal(normalizeEmail('  User@Example.COM '), 'user@example.com')
})
