const DEFAULT_DELAY_MS = 350

export const DEMO_ACCOUNTS = Object.freeze([
  Object.freeze({
    key: 'attendee',
    label: 'Attendee',
    email: 'amina@example.com',
    password: 'DemoPass123!',
    summary: 'Personal ticket wallet and public discovery.',
  }),
  Object.freeze({
    key: 'owner',
    label: 'Owner',
    email: 'grace@example.com',
    password: 'DemoPass123!',
    summary: 'Owns two organizations with organization switching.',
  }),
  Object.freeze({
    key: 'manager',
    label: 'Manager',
    email: 'daniel@example.com',
    password: 'DemoPass123!',
    summary: 'Manages event operations in one organization.',
  }),
  Object.freeze({
    key: 'usher',
    label: 'Usher',
    email: 'brian.ochieng@example.com',
    password: 'DemoPass123!',
    summary: 'Event-scoped check-in access only.',
  }),
])

export const DEMO_LOGIN = Object.freeze({
  email: DEMO_ACCOUNTS[0].email,
  password: DEMO_ACCOUNTS[0].password,
})

const INITIAL_USERS = [
  {
    userId: 'mock-user-1',
    firstName: 'Amina',
    lastName: 'Otieno',
    email: 'amina@example.com',
    phoneNumber: '+254700000001',
    password: 'DemoPass123!',
    accountStatus: 'ACTIVE',
    roles: ['ATTENDEE'],
  },
  {
    userId: 'mock-user-2',
    firstName: 'Grace',
    lastName: 'Wanjiku',
    email: 'grace@example.com',
    phoneNumber: '+254700000002',
    password: 'DemoPass123!',
    accountStatus: 'ACTIVE',
    roles: ['ORGANIZER'],
  },
  {
    userId: 'mock-user-3',
    firstName: 'Daniel',
    lastName: 'Kimani',
    email: 'daniel@example.com',
    phoneNumber: '+254700000003',
    password: 'DemoPass123!',
    accountStatus: 'ACTIVE',
    roles: ['ORGANIZER'],
  },
  {
    userId: 'mock-user-4',
    firstName: 'Brian',
    lastName: 'Ochieng',
    email: 'brian.ochieng@example.com',
    phoneNumber: '+254700000004',
    password: 'DemoPass123!',
    accountStatus: 'ACTIVE',
    roles: ['USHER'],
  },
]

let mockUsers = []
let nextUserNumber = 5

function resetState() {
  mockUsers = INITIAL_USERS.map((user) => ({
    ...user,
    roles: [...user.roles],
  }))
  nextUserNumber = 5
}

resetState()

export function resetMockAuth() {
  resetState()
}

export class AuthServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'AuthServiceError'
    this.field = options.field ?? null
    this.code = options.code ?? 'auth_error'
    this.status = options.status ?? null
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function normalizeEmailValue(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function normalizeTextValue(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function publicUser(user) {
  return {
    userId: user.userId,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    accountStatus: user.accountStatus,
    roles: [...user.roles],
  }
}

export async function login(values = {}, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const email = normalizeEmailValue(values.email)
  const password = typeof values.password === 'string' ? values.password : ''
  const user = mockUsers.find((candidate) => candidate.email === email)

  if (!user || user.password !== password) {
    throw new AuthServiceError('Email or password is incorrect.', {
      code: 'invalid_credentials',
      status: 401,
    })
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AuthServiceError('This account is not active.', {
      code: 'account_inactive',
      status: 403,
    })
  }

  return {
    authMode: 'mock',
    user: publicUser(user),
  }
}

export async function register(values = {}, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const email = normalizeEmailValue(values.email)
  const phoneNumber = normalizeTextValue(values.phoneNumber)

  if (mockUsers.some((user) => user.email === email)) {
    throw new AuthServiceError('An account with this email already exists.', {
      field: 'email',
      code: 'duplicate_email',
      status: 409,
    })
  }

  if (mockUsers.some((user) => user.phoneNumber === phoneNumber)) {
    throw new AuthServiceError(
      'An account with this phone number already exists.',
      {
        field: 'phoneNumber',
        code: 'duplicate_phone',
        status: 409,
      },
    )
  }

  const user = {
    userId: `mock-user-${nextUserNumber}`,
    firstName: normalizeTextValue(values.firstName),
    lastName: normalizeTextValue(values.lastName),
    email,
    phoneNumber,
    password: typeof values.password === 'string' ? values.password : '',
    accountStatus: 'ACTIVE',
    roles: ['ATTENDEE'],
  }
  nextUserNumber += 1
  mockUsers.push(user)

  return {
    authMode: 'mock',
    user: publicUser(user),
  }
}
