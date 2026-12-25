import { useEffect, useRef, useState } from 'react'
import { Button, Card } from '../../../components/index.js'
import {
  EVENT_ACTION,
  getAvailableEventActions,
} from '../eventLifecycle.js'
import {
  EventServiceError,
  cancelOrganizationEvent,
  completeOrganizationEvent,
  publishOrganizationEvent,
  unpublishOrganizationEvent,
} from '../mockEvents.js'

const ACTION_DEFINITIONS = Object.freeze({
  [EVENT_ACTION.PUBLISH]: Object.freeze({
    label: 'Publish event',
    initialVariant: 'secondary',
    title: 'Publish this event?',
    description:
      'Published events can appear in public event discovery and accept ticket sales where backend rules allow. The service confirms the final status.',
    confirmLabel: 'Confirm publish',
    pendingLabel: 'Publishing…',
    confirmVariant: 'primary',
    successMessage: 'Event published.',
  }),
  [EVENT_ACTION.UNPUBLISH]: Object.freeze({
    label: 'Unpublish event',
    initialVariant: 'secondary',
    title: 'Unpublish this event?',
    description:
      'The event will return to draft status and leave published event discovery. Existing sales are governed by backend rules.',
    confirmLabel: 'Confirm unpublish',
    pendingLabel: 'Unpublishing…',
    confirmVariant: 'secondary',
    successMessage: 'Event returned to draft.',
  }),
  [EVENT_ACTION.COMPLETE]: Object.freeze({
    label: 'Mark completed',
    initialVariant: 'secondary',
    title: 'Mark this event completed?',
    description:
      'Completed events become read-only and cannot be edited, published, or assigned ticket categories.',
    confirmLabel: 'Confirm completion',
    pendingLabel: 'Completing…',
    confirmVariant: 'secondary',
    successMessage: 'Event marked completed.',
  }),
  [EVENT_ACTION.CANCEL]: Object.freeze({
    label: 'Cancel event',
    initialVariant: 'danger',
    title: 'Cancel this event?',
    description:
      'Cancelled events are read-only and cannot be published, edited, or assigned ticket categories. This action cannot be undone.',
    confirmLabel: 'Confirm cancellation',
    pendingLabel: 'Cancelling…',
    confirmVariant: 'danger',
    successMessage: 'Event cancelled.',
  }),
})

const ACTION_SERVICES = Object.freeze({
  [EVENT_ACTION.PUBLISH]: publishOrganizationEvent,
  [EVENT_ACTION.UNPUBLISH]: unpublishOrganizationEvent,
  [EVENT_ACTION.COMPLETE]: completeOrganizationEvent,
  [EVENT_ACTION.CANCEL]: cancelOrganizationEvent,
})

export function EventLifecycleActions({
  event,
  userId,
  organizationId,
  onEventUpdated,
}) {
  const [pendingAction, setPendingAction] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const confirmButtonRef = useRef(null)
  const feedbackRef = useRef(null)

  useEffect(() => {
    if (pendingAction) {
      confirmButtonRef.current?.focus()
    }
  }, [pendingAction])

  useEffect(() => {
    if (feedback) {
      feedbackRef.current?.focus()
    }
  }, [feedback])

  const availableActions = getAvailableEventActions(event.status).filter(
    ({ action }) => ACTION_DEFINITIONS[action] && ACTION_SERVICES[action],
  )
  const pendingDefinition = pendingAction
    ? ACTION_DEFINITIONS[pendingAction]
    : null

  function chooseAction(action) {
    setFeedback(null)
    setPendingAction(action)
  }

  async function confirmAction() {
    if (isSubmitting || !pendingAction) {
      return
    }
    const definition = ACTION_DEFINITIONS[pendingAction]
    const service = ACTION_SERVICES[pendingAction]
    if (!definition || !service) {
      return
    }

    setFeedback(null)
    setIsSubmitting(true)
    try {
      const updatedEvent = await service(
        userId,
        organizationId,
        event.eventId,
      )
      onEventUpdated(updatedEvent)
      setPendingAction(null)
      setFeedback({ type: 'success', message: definition.successMessage })
    } catch (error) {
      setPendingAction(null)
      setFeedback({
        type: 'error',
        message:
          error instanceof EventServiceError
            ? error.message
            : 'Unable to update the event status. Please try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card as="section" aria-labelledby="event-actions-heading">
      <h2 id="event-actions-heading" className="mb-1 text-xl">
        Event actions
      </h2>
      <p className="mb-4 text-sm text-(--color-text-muted)">
        Status changes are reflected only after the service confirms them. In
        this mock, changes stay in memory and clear on reload.
      </p>

      {feedback && (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={[
            'mb-4 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border px-4 py-3 text-sm',
            feedback.type === 'error'
              ? 'border-(--color-danger) bg-(--color-danger-badge-bg) text-(--color-danger-badge-text)'
              : 'border-(--color-success) bg-(--color-success)/15 text-(--color-success)',
          ].join(' ')}
        >
          <p>{feedback.message}</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFeedback(null)}
          >
            Dismiss
          </Button>
        </div>
      )}

      {pendingDefinition ? (
        <div
          role="group"
          aria-labelledby="pending-event-action-heading"
          className="rounded-(--radius-md) border border-(--color-border-subtle) bg-(--color-surface-raised) p-4"
        >
          <h3
            id="pending-event-action-heading"
            className="mb-1 text-lg font-semibold"
          >
            {pendingDefinition.title}
          </h3>
          <p className="mb-4 text-sm text-(--color-text-muted)">
            {pendingDefinition.description}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={confirmButtonRef}
              type="button"
              variant={pendingDefinition.confirmVariant}
              loading={isSubmitting}
              onClick={confirmAction}
            >
              {isSubmitting
                ? pendingDefinition.pendingLabel
                : pendingDefinition.confirmLabel}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmitting}
              onClick={() => setPendingAction(null)}
            >
              Keep current status
            </Button>
          </div>
        </div>
      ) : availableActions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {availableActions.map(({ action }) => {
            const definition = ACTION_DEFINITIONS[action]
            return (
              <Button
                key={action}
                type="button"
                variant={definition.initialVariant}
                onClick={() => chooseAction(action)}
              >
                {definition.label}
              </Button>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-(--color-text-muted)">
          No lifecycle actions are available for this event in its current
          status.
        </p>
      )}
    </Card>
  )
}
