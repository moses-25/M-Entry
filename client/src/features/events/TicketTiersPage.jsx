import { useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Spinner,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { MockTicketTierNotice } from './components/MockTicketTierNotice.jsx'
import {
  canEditEvent,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from './eventPresentation.js'
import {
  formatMoneyMinor,
  formatTicketTierSaleWindow,
  getTicketTierAvailabilityBadge,
  getTicketTierAvailableQuantity,
} from './ticketTierPresentation.js'
import { TicketTierForm } from './TicketTierForm.jsx'
import { useEventTicketTiers } from './useEventTicketTiers.js'
import { useOrganizationEvent } from './useOrganizationEvent.js'

function TicketTierListItem({ tier, editable, onEdit }) {
  const availableQuantity = getTicketTierAvailableQuantity(tier)
  const availability = getTicketTierAvailabilityBadge(tier)

  return (
    <li>
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-xl">{tier.name}</h3>
            <p className="mt-1 text-2xl font-semibold text-(--color-brand-lime)">
              {formatMoneyMinor(tier.priceMinor, tier.currency)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={availability.variant}>{availability.label}</Badge>
            {editable && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onEdit(tier)}
              >
                Edit
              </Button>
            )}
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-(--color-border-subtle) pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Available
            </dt>
            <dd className="mt-1 text-2xl font-semibold text-(--color-text-primary)">
              {availableQuantity}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Total
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              {tier.totalQuantity}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Held
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              {tier.heldQuantity}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
              Sold
            </dt>
            <dd className="mt-1 text-(--color-text-primary)">
              {tier.soldQuantity}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-sm text-(--color-text-muted)">
          <span className="font-medium text-(--color-text-primary)">
            Sale window:
          </span>{' '}
          {formatTicketTierSaleWindow(tier)}
        </p>
      </Card>
    </li>
  )
}

function TicketTierManager({
  event,
  eventId,
  userId,
  organizationId,
}) {
  const { status, tiers, error, reload } = useEventTicketTiers({
    userId,
    organizationId,
    eventId,
  })
  const [editor, setEditor] = useState(null)
  const [notice, setNotice] = useState(null)
  const editable = canEditEvent(event)

  function handleSaved(savedTier, wasEditing) {
    setEditor(null)
    setNotice(
      wasEditing
        ? `"${savedTier.name}" ticket category updated.`
        : `"${savedTier.name}" ticket category created.`,
    )
    reload()
  }

  function openCreate() {
    setNotice(null)
    setEditor({ tier: null })
  }

  function openEdit(tier) {
    setNotice(null)
    setEditor({ tier })
  }

  return (
    <>
      <Card raised className="mb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
              Event
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl">{event.title}</h2>
              <Badge variant={getEventStatusBadgeVariant(event.status)}>
                {getEventStatusLabel(event.status)}
              </Badge>
            </div>
            <p className="mt-2 max-w-2xl text-sm text-(--color-text-muted)">
              Set ticket categories, prices, total quantities, and sale windows.
              Available capacity is calculated from total, held, and sold
              tickets.
            </p>
          </div>

          {editable && !editor && status === 'ready' && tiers.length > 0 && (
            <Button
              type="button"
              onClick={openCreate}
              className="self-start"
            >
              Add ticket category
            </Button>
          )}
        </div>

        {!editable && (
          <p className="mt-4 border-t border-(--color-border-subtle) pt-4 text-sm text-(--color-text-muted)">
            This event is {getEventStatusLabel(event.status).toLowerCase()} and
            its ticket categories are read-only.
          </p>
        )}
      </Card>

      {notice && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-(--color-success) bg-(--color-success)/15 px-4 py-3 text-sm text-(--color-success)"
        >
          <p>{notice}</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </Button>
        </div>
      )}

      {editor && (
        <div className="mb-6">
          <TicketTierForm
            key={editor.tier?.tierId ?? 'new-tier'}
            tier={editor.tier}
            eventId={eventId}
            userId={userId}
            organizationId={organizationId}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        </div>
      )}

      {status === 'loading' && (
        <Card>
          <div className="flex items-center gap-3 text-(--color-text-muted)">
            <Spinner label="Loading ticket categories" />
            <p role="status">Loading ticket categories…</p>
          </div>
        </Card>
      )}

      {status === 'error' && (
        <Card role="alert">
          <h2 className="mb-2 text-xl">Unable to load ticket categories</h2>
          <p className="mb-4 text-(--color-text-muted)">
            {error?.message ??
              'Something went wrong while loading this event’s ticket categories.'}
          </p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </Card>
      )}

      {status === 'ready' && tiers.length === 0 && (
        <Card>
          <h2 className="mb-2 text-xl">No ticket categories yet</h2>
          <p className="mb-5 max-w-2xl text-(--color-text-muted)">
            Add a ticket category to define pricing, total quantity, and a sale
            window for attendees.
          </p>
          {editable && !editor && (
            <Button type="button" onClick={openCreate}>
              Add ticket category
            </Button>
          )}
        </Card>
      )}

      {status === 'ready' && tiers.length > 0 && (
        <section aria-label={`Ticket categories for ${event.title}`}>
          <h2 className="sr-only">Ticket categories</h2>
          <ul className="grid gap-4">
            {tiers.map((tier) => (
              <TicketTierListItem
                key={tier.tierId}
                tier={tier}
                editable={editable && !editor}
                onEdit={openEdit}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function TicketTierContent({
  eventId,
  userId,
  organizationId,
  organizationName,
}) {
  const { status, event, error, reload } = useOrganizationEvent({
    userId,
    organizationId,
    eventId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading event" />
          <p role="status">Loading event…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    const isNotFound = error?.status === 404
    return (
      <Card role={isNotFound ? undefined : 'alert'}>
        <h2 className="mb-2 text-2xl">
          {isNotFound ? 'Event not found' : 'Unable to load this event'}
        </h2>
        <p className="mb-5 text-(--color-text-muted)">
          {isNotFound
            ? `This event does not exist in ${organizationName} or is no longer available there.`
            : (error?.message ??
              'Something went wrong while loading the event for ticket category management.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/app/events" variant="secondary">
            Back to events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  return (
    <TicketTierManager
      event={event}
      eventId={eventId}
      userId={userId}
      organizationId={organizationId}
    />
  )
}

export function TicketTiersPage() {
  const { eventId } = useParams()
  const { user, activeOrganization } = useWorkspace()

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card>
          <h1 className="mb-2 text-2xl">Organization access required</h1>
          <p className="text-(--color-text-muted)">
            Select an active organization membership to manage ticket
            categories.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        to={`/app/events/${eventId}`}
        className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
      >
        Back to event
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Organizer events
        </p>
        <h1 className="mb-3 text-4xl">Ticket categories</h1>
        <p className="text-(--color-text-muted)">
          Manage pricing, ticket quantities, sale periods, and availability for
          this event.
        </p>
      </header>

      <MockTicketTierNotice />

      <TicketTierContent
        key={`${activeOrganization.organizationId}:${eventId}`}
        eventId={eventId}
        userId={user.userId}
        organizationId={activeOrganization.organizationId}
        organizationName={activeOrganization.organizationName}
      />
    </div>
  )
}
