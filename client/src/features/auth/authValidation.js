const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const FIELD_LIMITS = Object.freeze({
  firstName: 100,
  lastName: 100,
  email: 255,
  phoneNumber: 20,
})

export const LOGIN_FIELD_ORDER = Object.freeze(['email', 'password'])

export const REGISTER_FIELD_ORDER = Object.freeze([
  'firstName',
  'lastName',
  'email',
  'phoneNumber',
  'password',
  'confirmPassword',
])

function textValue(value) {
  return typeof value === 'string' ? value : ''
}

export function normalizeEmail(value) {
  return textValue(value).trim().toLowerCase()
}

function validateEmail(value) {
  const email = textValue(value).trim()

  if (!email) {
    return 'Enter your email address.'
  }
  if (email.length > FIELD_LIMITS.email) {
    return `Email address must be ${FIELD_LIMITS.email} characters or fewer.`
  }
  if (!EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address.'
  }
  return undefined
}

export function validateLogin(values = {}) {
  const errors = {}

  const emailError = validateEmail(values.email)
  if (emailError) {
    errors.email = emailError
  }

  if (!textValue(values.password)) {
    errors.password = 'Enter your password.'
  }

  return errors
}

export function validateRegistration(values = {}) {
  const errors = {}

  const firstName = textValue(values.firstName).trim()
  if (!firstName) {
    errors.firstName = 'Enter your first name.'
  } else if (firstName.length > FIELD_LIMITS.firstName) {
    errors.firstName = `First name must be ${FIELD_LIMITS.firstName} characters or fewer.`
  }

  const lastName = textValue(values.lastName).trim()
  if (!lastName) {
    errors.lastName = 'Enter your last name.'
  } else if (lastName.length > FIELD_LIMITS.lastName) {
    errors.lastName = `Last name must be ${FIELD_LIMITS.lastName} characters or fewer.`
  }

  const emailError = validateEmail(values.email)
  if (emailError) {
    errors.email = emailError
  }

  const phoneNumber = textValue(values.phoneNumber).trim()
  if (!phoneNumber) {
    errors.phoneNumber = 'Enter your phone number.'
  } else if (phoneNumber.length > FIELD_LIMITS.phoneNumber) {
    errors.phoneNumber = `Phone number must be ${FIELD_LIMITS.phoneNumber} characters or fewer.`
  }

  if (!textValue(values.password)) {
    errors.password = 'Enter a password.'
  }

  if (!textValue(values.confirmPassword)) {
    errors.confirmPassword = 'Confirm your password.'
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}
