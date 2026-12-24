import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AuthServiceError,
  DEMO_ACCOUNTS,
  DEMO_LOGIN,
  login,
  register,
  resetMockAuth,
} from './mockAuth.js'

const VALID_REGISTRATION = {
  firstName: 'Brian',
  lastName: 'Mwangi',
  email: 'Brian@Example.com',
  phoneNumber: '+254711111111',
  password: 'mock-password',
  confirmPassword: 'mock-password',
}

test.beforeEach(() => {
  resetMockAuth()
})

test('demo login returns public user data without password or token', async () => {
  const result = await login(DEMO_LOGIN, { delayMs: 0 })

  assert.equal(result.authMode, 'mock')
  assert.equal(result.user.email, DEMO_LOGIN.email)
  assert.equal(result.user.firstName, 'Amina')
  assert.equal(result.token, undefined)
  assert.equal(result.user.password, undefined)
  assert.equal(Object.hasOwn(result.user, 'password'), false)
})

test('login normalizes email casing and whitespace', async () => {
  const result = await login(
    {
      email: `  ${DEMO_LOGIN.email.toUpperCase()}  `,
      password: DEMO_LOGIN.password,
    },
    { delayMs: 0 },
  )

  assert.equal(result.user.email, DEMO_LOGIN.email)
})

test('login rejects invalid credentials with a generic error', async () => {
  await assert.rejects(
    login(
      { email: DEMO_LOGIN.email, password: 'wrong-password' },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof AuthServiceError)
      assert.equal(error.field, null)
      assert.equal(error.code, 'invalid_credentials')
      assert.equal(error.message, 'Email or password is incorrect.')
      return true
    },
  )
})

test('registration creates an in-memory account that can sign in', async () => {
  const registered = await register(VALID_REGISTRATION, { delayMs: 0 })

  assert.equal(registered.authMode, 'mock')
  assert.equal(registered.user.email, 'brian@example.com')
  assert.deepEqual(registered.user.roles, ['ATTENDEE'])
  assert.equal(registered.user.password, undefined)

  const signedIn = await login(
    {
      email: VALID_REGISTRATION.email,
      password: VALID_REGISTRATION.password,
    },
    { delayMs: 0 },
  )

  assert.equal(signedIn.user.email, 'brian@example.com')
})

test('registration rejects duplicate email on the email field', async () => {
  await assert.rejects(
    register(
      { ...VALID_REGISTRATION, email: DEMO_LOGIN.email },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof AuthServiceError)
      assert.equal(error.field, 'email')
      assert.equal(error.code, 'duplicate_email')
      return true
    },
  )
})

test('registration rejects duplicate phone on the phone field', async () => {
  await assert.rejects(
    register(
      { ...VALID_REGISTRATION, phoneNumber: '+254700000001' },
      { delayMs: 0 },
    ),
    (error) => {
      assert.ok(error instanceof AuthServiceError)
      assert.equal(error.field, 'phoneNumber')
      assert.equal(error.code, 'duplicate_phone')
      return true
    },
  )
})

test('demo accounts expose distinct attendee, organizer, and usher contexts', async () => {
  const attendee = await login(DEMO_ACCOUNTS[0], { delayMs: 0 })
  const owner = await login(DEMO_ACCOUNTS[1], { delayMs: 0 })
  const manager = await login(DEMO_ACCOUNTS[2], { delayMs: 0 })
  const usher = await login(DEMO_ACCOUNTS[3], { delayMs: 0 })

  assert.deepEqual(attendee.user.roles, ['ATTENDEE'])
  assert.deepEqual(owner.user.roles, ['ORGANIZER'])
  assert.deepEqual(manager.user.roles, ['ORGANIZER'])
  assert.deepEqual(usher.user.roles, ['USHER'])
  assert.notEqual(owner.user.userId, manager.user.userId)
})
