import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Button,
  ButtonLink,
  Card,
  FormField,
  Input,
  Spinner,
  Textarea,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import { MockEventNotice } from './components/MockEventNotice.jsx'
import {
  canEditEvent,
  getEventStatusLabel,
} from './eventPresentation.js'
import {
  EVENT_FIELD_LIMITS,
  EVENT_FIELD_ORDER,
  buildEventPayload,
  toDateTimeLocalValue,
  validateEventForm,
} from './eventValidation.js'
import {
  EventServiceError,
  createOrganizationEvent,
  updateOrganizationEvent,
} from './mockEvents.js'
import { useOrganizationEvent } from './useOrganizationEvent.js'

const FIELD_IDS = Object.freeze({
  title: 'event-title',
  description: 'event-description',
  venueName: 'event-venue-name',
  venueAddress: 'event-venue-address',
  startsAt: 'event-starts-at',
  endsAt: 'event-ends-at',
})

function getInitialValues(event) {
  if (!event) {
    return {
      title: '',
      description: '',
      venueName: '',
      venueAddress: '',
      startsAt: '',
      endsAt: '',
    }
  }
  return {
    title: event.title,
    description: event.description ?? '',
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    startsAt: toDateTimeLocalValue(event.startsAt),
    endsAt: toDateTimeLocalValue(event.endsAt),
  }
}

function focusField(field) {
  document.getElementById(FIELD_IDS[field])?.focus()
}

function FormStatus({ status }) {
  if (!status) {
    return null
  }

  return (
    <p
      role={status.type === 'error' ? 'alert' : 'status'}
      className={[
        'rounded-(--radius-md) border px-4 py-3 text-sm',
        status.type === 'error'
          ? 'border-(--color-danger) bg-(--color-danger-badge-bg) text-(--color-danger-badge-text)'
          : 'border-(--color-success) bg-(--color-success)/15 text-(--color-success)',
      ].join(' ')}
    >
      {status.message}
    </p>
  )
}

function EventForm({ event, userId, organizationId }) {
  const navigate = useNavigate()
  const isEditing = Boolean(event)
  const [values, setValues] = useState(() => getInitialValues(event))
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const cancelPath = isEditing
    ? `/app/events/${event.eventId}`
    : '/app/events'

  function updateErrorsForFields(currentErrors, nextValues, fieldNames) {
    const validation = validateEventForm(nextValues)
    const nextErrors = { ...currentErrors }
    for (const field of fieldNames) {
      if (validation[field]) {
        nextErrors[field] = validation[field]
      } else {
        delete nextErrors[field]
      }
    }
    return nextErrors
  }

  function handleChange(event) {
    const { name, value } = event.target
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    setStatus(null)

    const affectedFields =
      name === 'startsAt' || name === 'endsAt'
        ? ['startsAt', 'endsAt']
        : [name]
    setErrors((currentErrors) => {
      if (!affectedFields.some((field) => currentErrors[field])) {
        return currentErrors
      }
      return updateErrorsForFields(currentErrors, nextValues, affectedFields)
    })
  }

  function handleBlur(event) {
    const { name } = event.target
    const affectedFields =
      name === 'startsAt' || name === 'endsAt'
        ? ['startsAt', 'endsAt']
        : [name]
    setErrors((currentErrors) =>
      updateErrorsForFields(currentErrors, values, affectedFields),
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    const nextErrors = validateEventForm(values)
    setErrors(nextErrors)
    const firstInvalidField = EVENT_FIELD_ORDER.find(
      (field) => nextErrors[field],
    )
    if (firstInvalidField) {
      setStatus(null)
      focusField(firstInvalidField)
      return
    }

    setStatus(null)
    setIsSubmitting(true)
    const payload = buildEventPayload(values)

    try {
      const savedEvent = isEditing
        ? await updateOrganizationEvent(
            userId,
            organizationId,
            event.eventId,
            payload,
          )
        : await createOrganizationEvent(userId, organizationId, payload)

      navigate(`/app/events/${savedEvent.eventId}`, {
        replace: true,
        state: {
          notice: isEditing
            ? 'Event details updated.'
            : 'Draft event created.',
        },
      })
    } catch (error) {
      if (error instanceof EventServiceError) {
        const fieldErrors = error.fieldErrors ?? {}
        const firstServerField = EVENT_FIELD_ORDER.find(
          (field) => fieldErrors[field],
        )
        if (firstServerField) {
          setErrors(fieldErrors)
          focusField(firstServerField)
        }
        setStatus({ type: 'error', message: error.message })
      } else {
        setStatus({
          type: 'error',
          message: 'Unable to save the event. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card as="form" noValidate onSubmit={handleSubmit}>
      <div className="flex flex-col gap-5">
        <FormStatus status={status} />

        <FormField
          id={FIELD_IDS.title}
          label="Event title"
          error={errors.title}
          required
        >
          <Input
            id={FIELD_IDS.title}
            name="title"
            type="text"
            autoComplete="off"
            placeholder="e.g. Nairobi Sound Night"
            maxLength={EVENT_FIELD_LIMITS.title}
            value={values.title}
            disabled={isSubmitting}
            error={Boolean(errors.title)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <FormField
          id={FIELD_IDS.description}
          label="Description"
          helperText="Optional. Up to 2000 characters."
          error={errors.description}
        >
          <Textarea
            id={FIELD_IDS.description}
            name="description"
            rows={4}
            placeholder="What should attendees expect?"
            maxLength={EVENT_FIELD_LIMITS.description}
            value={values.description}
            disabled={isSubmitting}
            error={Boolean(errors.description)}
            onChange={handleChange}
            onBlur={handleBlur}
          />
        </FormField>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id={FIELD_IDS.venueName}
            label="Venue name"
            error={errors.venueName}
            required
          >
            <Input
              id={FIELD_IDS.venueName}
              name="venueName"
              type="text"
              autoComplete="off"
              placeholder="e.g. The Alchemist Bar"
              maxLength={EVENT_FIELD_LIMITS.venueName}
              value={values.venueName}
              disabled={isSubmitting}
              error={Boolean(errors.venueName)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.venueAddress}
            label="Venue address"
            error={errors.venueAddress}
            required
          >
            <Input
              id={FIELD_IDS.venueAddress}
              name="venueAddress"
              type="text"
              autoComplete="off"
              placeholder="e.g. Parklands, Nairobi"
              maxLength={EVENT_FIELD_LIMITS.venueAddress}
              value={values.venueAddress}
              disabled={isSubmitting}
              error={Boolean(errors.venueAddress)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id={FIELD_IDS.startsAt}
            label="Start date and time"
            helperText="Enter the start in your local time."
            error={errors.startsAt}
            required
          >
            <Input
              id={FIELD_IDS.startsAt}
              name="startsAt"
              type="datetime-local"
              value={values.startsAt}
              disabled={isSubmitting}
              error={Boolean(errors.startsAt)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.endsAt}
            label="End date and time"
            helperText="Enter the end in your local time."
            error={errors.endsAt}
            required
          >
            <Input
              id={FIELD_IDS.endsAt}
              name="endsAt"
              type="datetime-local"
              value={values.endsAt}
              disabled={isSubmitting}
              error={Boolean(errors.endsAt)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 border-t border-(--color-border-subtle) pt-6">
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting
            ? isEditing
              ? 'Saving changes…'
              : 'Creating event…'
            : isEditing
              ? 'Save changes'
              : 'Create event'}
        </Button>
        <ButtonLink to={cancelPath} variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </Card>
  )
}

function EditEventLoader({ userId, organizationId, organizationName, eventId }) {
  const { status, event, error, reload } = useOrganizationEvent({
    userId,
    organizationId,
    eventId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading event for editing" />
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
              'Something went wrong while loading the event for editing.')}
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

  if (!canEditEvent(event)) {
    return (
      <Card>
        <h2 className="mb-2 text-2xl">This event is read-only</h2>
        <p className="mb-5 text-(--color-text-muted)">
          {event.title} is marked{' '}
          {getEventStatusLabel(event.status).toLowerCase()} and can no longer
          be edited.
        </p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/app/events/${event.eventId}`} variant="secondary">
            Back to event
          </ButtonLink>
          <ButtonLink to="/app/events" variant="secondary">
            Back to events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  return (
    <EventForm
      key={`${organizationId}:${event.eventId}`}
      event={event}
      userId={userId}
      organizationId={organizationId}
    />
  )
}

export function EventFormPage() {
  const { eventId } = useParams()
  const { user, activeOrganization } = useWorkspace()

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <h1 className="mb-2 text-2xl">Organization access required</h1>
          <p className="text-(--color-text-muted)">
            Select an active organization membership to manage events.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        to={eventId ? `/app/events/${eventId}` : '/app/events'}
        className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
      >
        {eventId ? 'Back to event' : 'Back to events'}
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Organizer events
        </p>
        <h1 className="mb-3 text-4xl">
          {eventId ? 'Edit event' : 'Create event'}
        </h1>
        <p className="text-(--color-text-muted)">
          {eventId
            ? 'Update the event details below.'
            : `Create a draft event for ${activeOrganization.organizationName}.`}
        </p>
      </header>

      <MockEventNotice />

      {eventId ? (
        <EditEventLoader
          key={`${activeOrganization.organizationId}:${eventId}`}
          userId={user.userId}
          organizationId={activeOrganization.organizationId}
          organizationName={activeOrganization.organizationName}
          eventId={eventId}
        />
      ) : (
        <EventForm
          key={activeOrganization.organizationId}
          event={null}
          userId={user.userId}
          organizationId={activeOrganization.organizationId}
        />
      )}
    </div>
  )
}
