import test from 'node:test'
import assert from 'node:assert/strict'
import {
  OrganizationServiceError,
  getMyOrganization,
  listMyOrganizations,
  resetMockOrganizations,
  revokeMockOrganizationMembership,
} from './mockOrganizations.js'

test.beforeEach(() => {
  resetMockOrganizations()
})

test('listMyOrganizations returns active memberships with the membership role', async () => {
  const ownerOrganizations = await listMyOrganizations('mock-user-2', {
    delayMs: 0,
  })
  const managerOrganizations = await listMyOrganizations('mock-user-3', {
    delayMs: 0,
  })

  assert.equal(ownerOrganizations.length, 2)
  assert.deepEqual(
    ownerOrganizations.map((organization) => organization.organizationId),
    ['org-nairobi-live', 'org-coast-culture'],
  )
  assert.ok(
    ownerOrganizations.every(
      (organization) => organization.organizationRole === 'OWNER',
    ),
  )

  assert.equal(managerOrganizations.length, 1)
  assert.equal(managerOrganizations[0].organizationRole, 'MANAGER')
})

test('listMyOrganizations returns an empty list for users without memberships', async () => {
  assert.deepEqual(await listMyOrganizations('mock-user-1', { delayMs: 0 }), [])
  assert.deepEqual(await listMyOrganizations('unknown-user', { delayMs: 0 }), [])
  assert.deepEqual(await listMyOrganizations(null, { delayMs: 0 }), [])
})

test('removed memberships are not returned by listMyOrganizations', async () => {
  const organizations = await listMyOrganizations('mock-user-2', {
    delayMs: 0,
  })

  assert.equal(
    organizations.some(
      (organization) => organization.organizationId === 'org-rift-events',
    ),
    false,
  )
})

test('getMyOrganization returns the selected active membership', async () => {
  const organization = await getMyOrganization(
    'mock-user-2',
    'org-coast-culture',
    { delayMs: 0 },
  )

  assert.equal(organization.organizationName, 'Coast Culture Group')
  assert.equal(organization.organizationRole, 'OWNER')
  assert.equal(organization.membershipStatus, 'ACTIVE')
})

test('getMyOrganization rejects removed memberships as revoked access', async () => {
  await assert.rejects(
    getMyOrganization('mock-user-2', 'org-rift-events', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof OrganizationServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )
})

test('revoking a membership removes it from the list and rejects selection', async () => {
  revokeMockOrganizationMembership('mock-user-2', 'org-coast-culture')

  const organizations = await listMyOrganizations('mock-user-2', {
    delayMs: 0,
  })
  assert.deepEqual(
    organizations.map((organization) => organization.organizationId),
    ['org-nairobi-live'],
  )

  await assert.rejects(
    getMyOrganization('mock-user-2', 'org-coast-culture', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof OrganizationServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      return true
    },
  )
})

test('getMyOrganization rejects users without a membership', async () => {
  await assert.rejects(
    getMyOrganization('mock-user-1', 'org-nairobi-live', { delayMs: 0 }),
    (error) => {
      assert.ok(error instanceof OrganizationServiceError)
      assert.equal(error.code, 'organization_access_revoked')
      assert.equal(error.status, 403)
      return true
    },
  )
})
