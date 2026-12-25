import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WORKSPACE_KINDS,
  getWorkspaceNavigation,
  hasWorkspaceCapability,
  resolveWorkspaceContext,
} from './workspaceContext.js'

const ACTIVE_OWNER_ORG = {
  organizationId: 'org-1',
  organizationName: 'Nairobi Live Collective',
  organizationRole: 'OWNER',
}

const ACTIVE_MANAGER_ORG = {
  organizationId: 'org-1',
  organizationName: 'Nairobi Live Collective',
  organizationRole: 'MANAGER',
}

test('owner context exposes owner and event-operation capabilities', () => {
  const workspace = resolveWorkspaceContext(
    { roles: ['ORGANIZER'] },
    ACTIVE_OWNER_ORG,
  )

  assert.equal(workspace.kind, WORKSPACE_KINDS.OWNER)
  assert.equal(workspace.roleCode, 'OWNER')
  assert.equal(workspace.organizationScoped, true)
  assert.deepEqual(workspace.capabilities, {
    organizationAdministration: true,
    eventOperations: true,
    assignedCheckIn: false,
    personalTickets: false,
  })
  assert.deepEqual(getWorkspaceNavigation(workspace), [
    { label: 'Overview', to: '/app', end: true },
    { label: 'Events', to: '/app/events', end: false },
    { label: 'Orders & attendees', to: '/app/orders', end: false },
  ])
})

test('manager context is not conflated with owner administration', () => {
  const ownerWorkspace = resolveWorkspaceContext(
    { roles: ['ORGANIZER'] },
    ACTIVE_OWNER_ORG,
  )
  const managerWorkspace = resolveWorkspaceContext(
    { roles: ['ORGANIZER'] },
    ACTIVE_MANAGER_ORG,
  )

  assert.equal(managerWorkspace.kind, WORKSPACE_KINDS.MANAGER)
  assert.equal(managerWorkspace.roleCode, 'MANAGER')
  assert.equal(managerWorkspace.capabilities.eventOperations, true)
  assert.equal(managerWorkspace.capabilities.organizationAdministration, false)
  assert.notEqual(managerWorkspace.label, ownerWorkspace.label)
  assert.notEqual(
    managerWorkspace.description,
    ownerWorkspace.description,
  )
  assert.deepEqual(getWorkspaceNavigation(managerWorkspace), [
    { label: 'Overview', to: '/app', end: true },
    { label: 'Events', to: '/app/events', end: false },
    { label: 'Orders & attendees', to: '/app/orders', end: false },
  ])
})

test('usher context exposes only assigned check-in workflows', () => {
  const workspace = resolveWorkspaceContext(
    { roles: ['ATTENDEE', 'USHER'] },
    null,
  )

  assert.equal(workspace.kind, WORKSPACE_KINDS.USHER)
  assert.equal(workspace.capabilities.assignedCheckIn, true)
  assert.equal(workspace.capabilities.eventOperations, false)
  assert.equal(workspace.capabilities.organizationAdministration, false)
  assert.equal(workspace.capabilities.personalTickets, false)
  assert.equal(workspace.organizationScoped, false)
  assert.deepEqual(getWorkspaceNavigation(workspace), [
    { label: 'Overview', to: '/app', end: true },
    { label: 'Assigned check-in', to: '/app/check-in', end: false },
  ])
})

test('attendee context focuses on personal tickets', () => {
  const workspace = resolveWorkspaceContext({ roles: ['ATTENDEE'] }, null)

  assert.equal(workspace.kind, WORKSPACE_KINDS.ATTENDEE)
  assert.equal(workspace.capabilities.personalTickets, true)
  assert.equal(workspace.capabilities.eventOperations, false)
  assert.equal(workspace.organizationScoped, false)
  assert.deepEqual(getWorkspaceNavigation(workspace), [
    { label: 'Overview', to: '/app', end: true },
    { label: 'My tickets', to: '/app/tickets', end: false },
  ])
})

test('organizer without an active membership sees an organization empty context', () => {
  const workspace = resolveWorkspaceContext(
    { roles: ['ORGANIZER'] },
    null,
  )

  assert.equal(
    workspace.kind,
    WORKSPACE_KINDS.ORGANIZER_WITHOUT_ORGANIZATION,
  )
  assert.equal(workspace.organizationScoped, true)
  assert.equal(workspace.capabilities.eventOperations, false)
  assert.equal(workspace.capabilities.organizationAdministration, false)
})

test('unknown roles receive a restricted empty workspace', () => {
  const workspace = resolveWorkspaceContext({ roles: [] }, null)

  assert.equal(workspace.kind, WORKSPACE_KINDS.RESTRICTED)
  assert.deepEqual(workspace.capabilities, {
    organizationAdministration: false,
    eventOperations: false,
    assignedCheckIn: false,
    personalTickets: false,
  })
  assert.deepEqual(getWorkspaceNavigation(workspace), [])
})

test('capability checks require an explicit true value and fail closed when data is missing', () => {
  assert.equal(
    hasWorkspaceCapability(
      { capabilities: { personalTickets: true } },
      'personalTickets',
    ),
    true,
  )
  assert.equal(
    hasWorkspaceCapability(
      { capabilities: { personalTickets: false } },
      'personalTickets',
    ),
    false,
  )
  assert.equal(
    hasWorkspaceCapability(
      { capabilities: { personalTickets: 'true' } },
      'personalTickets',
    ),
    false,
  )
  assert.equal(
    hasWorkspaceCapability({ capabilities: {} }, 'personalTickets'),
    false,
  )
  assert.equal(hasWorkspaceCapability({}, 'personalTickets'), false)
  assert.equal(hasWorkspaceCapability(null, 'personalTickets'), false)
})

test('navigation visibility follows capability decisions and hides unavailable items', () => {
  assert.deepEqual(
    getWorkspaceNavigation({
      kind: WORKSPACE_KINDS.ATTENDEE,
      capabilities: { personalTickets: false },
    }),
    [{ label: 'Overview', to: '/app', end: true }],
  )
  assert.deepEqual(
    getWorkspaceNavigation({
      kind: WORKSPACE_KINDS.USHER,
      capabilities: { assignedCheckIn: false },
    }),
    [{ label: 'Overview', to: '/app', end: true }],
  )
  assert.deepEqual(
    getWorkspaceNavigation({
      kind: WORKSPACE_KINDS.OWNER,
      capabilities: { eventOperations: false },
    }),
    [{ label: 'Overview', to: '/app', end: true }],
  )
  assert.deepEqual(
    getWorkspaceNavigation({
      kind: WORKSPACE_KINDS.ATTENDEE,
      capabilities: { personalTickets: true },
    }),
    [
      { label: 'Overview', to: '/app', end: true },
      { label: 'My tickets', to: '/app/tickets', end: false },
    ],
  )
  assert.deepEqual(
    getWorkspaceNavigation({
      kind: WORKSPACE_KINDS.RESTRICTED,
      capabilities: { personalTickets: true, assignedCheckIn: true },
    }),
    [],
  )
  assert.deepEqual(getWorkspaceNavigation({ kind: WORKSPACE_KINDS.ATTENDEE }), [
    { label: 'Overview', to: '/app', end: true },
  ])
})
