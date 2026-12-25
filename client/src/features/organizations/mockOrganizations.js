const DEFAULT_DELAY_MS = 250

const ORGANIZATIONS = [
  {
    organizationId: 'org-nairobi-live',
    organizationName: 'Nairobi Live Collective',
    description: 'Independent live music and culture events in Nairobi.',
    contactEmail: 'hello@nairobilive.example',
    contactPhone: '+254700100100',
    status: 'ACTIVE',
  },
  {
    organizationId: 'org-coast-culture',
    organizationName: 'Coast Culture Group',
    description: 'Community-led arts and heritage events along the coast.',
    contactEmail: 'hello@coastculture.example',
    contactPhone: '+254700100200',
    status: 'ACTIVE',
  },
  {
    organizationId: 'org-rift-events',
    organizationName: 'Rift Events Studio',
    description: 'Regional event production collective.',
    contactEmail: 'hello@riftevents.example',
    contactPhone: '+254700100300',
    status: 'ACTIVE',
  },
]

const INITIAL_MEMBERSHIPS = [
  {
    userId: 'mock-user-2',
    organizationId: 'org-nairobi-live',
    organizationRole: 'OWNER',
    membershipStatus: 'ACTIVE',
    joinedAt: '2025-01-15T08:00:00.000Z',
  },
  {
    userId: 'mock-user-2',
    organizationId: 'org-coast-culture',
    organizationRole: 'OWNER',
    membershipStatus: 'ACTIVE',
    joinedAt: '2025-06-02T09:30:00.000Z',
  },
  {
    userId: 'mock-user-2',
    organizationId: 'org-rift-events',
    organizationRole: 'MANAGER',
    membershipStatus: 'REMOVED',
    joinedAt: '2024-11-20T12:00:00.000Z',
  },
  {
    userId: 'mock-user-3',
    organizationId: 'org-nairobi-live',
    organizationRole: 'MANAGER',
    membershipStatus: 'ACTIVE',
    joinedAt: '2025-03-10T10:15:00.000Z',
  },
]

let memberships = []

function resetState() {
  memberships = INITIAL_MEMBERSHIPS.map((membership) => ({ ...membership }))
}

resetState()

export function resetMockOrganizations() {
  resetState()
}

export class OrganizationServiceError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'OrganizationServiceError'
    this.code = options.code ?? 'organization_error'
    this.status = options.status ?? null
  }
}

function wait(delayMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function toOrganizationView(organization, membership) {
  return {
    organizationId: organization.organizationId,
    organizationName: organization.organizationName,
    description: organization.description,
    contactEmail: organization.contactEmail,
    contactPhone: organization.contactPhone,
    status: organization.status,
    organizationRole: membership.organizationRole,
    membershipStatus: membership.membershipStatus,
    joinedAt: membership.joinedAt,
  }
}

function findOrganization(organizationId) {
  return ORGANIZATIONS.find(
    (organization) => organization.organizationId === organizationId,
  )
}

function findMembership(userId, organizationId) {
  return memberships.find(
    (membership) =>
      membership.userId === userId &&
      membership.organizationId === organizationId,
  )
}

export async function listMyOrganizations(userId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  if (typeof userId !== 'string' || !userId) {
    return []
  }

  return memberships
    .filter(
      (membership) =>
        membership.userId === userId &&
        membership.membershipStatus === 'ACTIVE',
    )
    .map((membership) => {
      const organization = findOrganization(membership.organizationId)
      if (!organization || organization.status !== 'ACTIVE') {
        return null
      }
      return toOrganizationView(organization, membership)
    })
    .filter(Boolean)
}

export async function getMyOrganization(userId, organizationId, options = {}) {
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS
  await wait(delayMs)

  const membership = findMembership(userId, organizationId)
  if (!membership || membership.membershipStatus === 'REMOVED') {
    throw new OrganizationServiceError(
      'You no longer have access to this organization. Choose another active organization or contact an owner.',
      {
        code: 'organization_access_revoked',
        status: 403,
      },
    )
  }

  if (membership.membershipStatus !== 'ACTIVE') {
    throw new OrganizationServiceError(
      'Your organization membership is suspended. Contact an owner for access.',
      {
        code: 'organization_membership_suspended',
        status: 403,
      },
    )
  }

  const organization = findOrganization(organizationId)
  if (!organization || organization.status !== 'ACTIVE') {
    throw new OrganizationServiceError(
      'This organization is not active. Choose another active organization.',
      {
        code: 'organization_inactive',
        status: 403,
      },
    )
  }

  return toOrganizationView(organization, membership)
}

export function revokeMockOrganizationMembership(userId, organizationId) {
  const membership = findMembership(userId, organizationId)
  if (membership) {
    membership.membershipStatus = 'REMOVED'
  }
}
