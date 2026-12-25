export const WORKSPACE_KINDS = Object.freeze({
  LOADING: 'loading',
  OWNER: 'owner',
  MANAGER: 'manager',
  USHER: 'usher',
  ATTENDEE: 'attendee',
  ORGANIZER_WITHOUT_ORGANIZATION: 'organizer-without-organization',
  RESTRICTED: 'restricted',
})

const NO_CAPABILITIES = Object.freeze({
  organizationAdministration: false,
  eventOperations: false,
  assignedCheckIn: false,
  personalTickets: false,
})

function workspaceContext(overrides) {
  return {
    kind: WORKSPACE_KINDS.RESTRICTED,
    eyebrow: 'Workspace access',
    label: 'No workspace assigned',
    roleCode: 'NO ROLE',
    description:
      'No active workspace matches the roles returned for this account. Contact an administrator if you believe you should have access.',
    organizationScoped: false,
    responsibilities: [
      'No navigation capabilities are available for this context.',
    ],
    capabilities: { ...NO_CAPABILITIES },
    ...overrides,
  }
}

export function resolveWorkspaceContext(user, activeOrganization) {
  const roles = new Set(
    Array.isArray(user?.roles)
      ? user.roles.filter((role) => typeof role === 'string')
      : [],
  )
  const organizationRole =
    activeOrganization?.organizationId && activeOrganization?.organizationRole
      ? activeOrganization.organizationRole
      : null

  if (organizationRole === 'OWNER') {
    return workspaceContext({
      kind: WORKSPACE_KINDS.OWNER,
      eyebrow: 'Organization owner',
      label: 'Owner workspace',
      roleCode: 'OWNER',
      description:
        'Manage organization-scoped operations with owner-level context. Navigation follows the roles and membership returned by the API.',
      organizationScoped: true,
      responsibilities: [
        'Organization ownership and organization-level controls',
        'Event operations for the active organization',
        'Switching between active organization memberships',
      ],
      capabilities: {
        ...NO_CAPABILITIES,
        organizationAdministration: true,
        eventOperations: true,
      },
    })
  }

  if (organizationRole === 'MANAGER') {
    return workspaceContext({
      kind: WORKSPACE_KINDS.MANAGER,
      eyebrow: 'Organization manager',
      label: 'Manager workspace',
      roleCode: 'MANAGER',
      description:
        'Run event operations for the active organization. Owner-only administration and financial or destructive controls are not included in this workspace.',
      organizationScoped: true,
      responsibilities: [
        'Event operations for the active organization',
        'Organization-scoped access without owner administration',
        'Switching among active memberships when available',
      ],
      capabilities: {
        ...NO_CAPABILITIES,
        eventOperations: true,
      },
    })
  }

  if (roles.has('USHER')) {
    return workspaceContext({
      kind: WORKSPACE_KINDS.USHER,
      eyebrow: 'Event access',
      label: 'Usher check-in',
      roleCode: 'USHER',
      description:
        'Your workspace is limited to check-in workflows for events assigned to your account. Organizer and organization management tools are not part of Usher access.',
      responsibilities: [
        'Check-in workflows for assigned events only',
        'No organization or event management navigation',
        'Backend validates every assignment and ticket status',
      ],
      capabilities: {
        ...NO_CAPABILITIES,
        assignedCheckIn: true,
      },
    })
  }

  if (roles.has('ATTENDEE')) {
    return workspaceContext({
      kind: WORKSPACE_KINDS.ATTENDEE,
      eyebrow: 'Personal access',
      label: 'My tickets',
      roleCode: 'ATTENDEE',
      description:
        'Keep track of tickets issued to your account and discover public events. Organizer workspaces are not shown for Attendee access.',
      responsibilities: [
        'Your own issued tickets',
        'Public event discovery',
        'No organization or event management tools',
      ],
      capabilities: {
        ...NO_CAPABILITIES,
        personalTickets: true,
      },
    })
  }

  if (roles.has('ORGANIZER')) {
    return workspaceContext({
      kind: WORKSPACE_KINDS.ORGANIZER_WITHOUT_ORGANIZATION,
      eyebrow: 'Organization context',
      label: 'Organization access required',
      roleCode: 'ORGANIZER',
      description:
        'Your account has organizer access, but there is no active organization membership to scope event management. Ask an organization owner to activate or restore your membership.',
      organizationScoped: true,
      responsibilities: [
        'An active organization membership is required',
        'Organization context must come from the API',
      ],
    })
  }

  return workspaceContext()
}

export function hasWorkspaceCapability(workspace, capability) {
  return workspace?.capabilities?.[capability] === true
}

const OVERVIEW_NAVIGATION_ITEM = Object.freeze({
  label: 'Overview',
  to: '/app',
  end: true,
})

const CAPABILITY_NAVIGATION_ITEMS = Object.freeze([
  Object.freeze({
    label: 'Events',
    to: '/app/events',
    end: false,
    capability: 'eventOperations',
  }),
  Object.freeze({
    label: 'Orders & attendees',
    to: '/app/orders',
    end: false,
    capability: 'eventOperations',
  }),
  Object.freeze({
    label: 'Assigned check-in',
    to: '/app/check-in',
    end: false,
    capability: 'assignedCheckIn',
  }),
  Object.freeze({
    label: 'My tickets',
    to: '/app/tickets',
    end: false,
    capability: 'personalTickets',
  }),
])

const NAVIGABLE_WORKSPACE_KINDS = new Set([
  WORKSPACE_KINDS.LOADING,
  WORKSPACE_KINDS.OWNER,
  WORKSPACE_KINDS.MANAGER,
  WORKSPACE_KINDS.USHER,
  WORKSPACE_KINDS.ATTENDEE,
  WORKSPACE_KINDS.ORGANIZER_WITHOUT_ORGANIZATION,
])

export function getWorkspaceNavigation(workspace) {
  if (!workspace || !NAVIGABLE_WORKSPACE_KINDS.has(workspace.kind)) {
    return []
  }

  const items = [OVERVIEW_NAVIGATION_ITEM]
  for (const item of CAPABILITY_NAVIGATION_ITEMS) {
    if (hasWorkspaceCapability(workspace, item.capability)) {
      items.push(
        Object.freeze({
          label: item.label,
          to: item.to,
          end: item.end,
        }),
      )
    }
  }
  return items
}
