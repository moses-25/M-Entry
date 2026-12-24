import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  FormField,
  Spinner,
  Textarea,
} from '../../components/index.js'
import { useWorkspace } from '../app-shell/useWorkspace.js'
import {
  formatEventDateTime,
  getEventStatusBadgeVariant,
  getEventStatusLabel,
} from '../events/eventPresentation.js'
import { formatOrderDateTime } from '../orders/orderPresentation.js'
import {
  getScanResultBadgeVariant,
  getScanResultLabel,
} from './checkinPresentation.js'
import { MockCheckInNotice } from './components/MockCheckInNotice.jsx'
import { SCAN_RESULT, submitMockScan } from './mockCheckin.js'
import { useAssignedCheckInEvent } from './useAssignedCheckInEvent.js'
import { useOnlineStatus } from './useOnlineStatus.js'

function ScanResultCard({ scanResult }) {
  const isAccepted = scanResult.result === SCAN_RESULT.VALID

  return (
    <Card
      role={isAccepted ? 'status' : 'alert'}
      className={
        isAccepted
          ? 'border-(--color-success)'
          : 'border-(--color-danger)'
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
            Latest scan result
          </p>
          <h2 className="text-2xl">
            {getScanResultLabel(scanResult.result)}
          </h2>
        </div>
        <Badge variant={getScanResultBadgeVariant(scanResult.result)}>
          {getScanResultLabel(scanResult.result)}
        </Badge>
      </div>
      <p className="mt-3 text-(--color-text-muted)">{scanResult.message}</p>
      <dl className="mt-5 grid gap-3 border-t border-(--color-border-subtle) pt-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-(--color-text-muted)">Scan reference</dt>
          <dd className="mt-1 break-all">{scanResult.scanId}</dd>
        </div>
        <div>
          <dt className="text-(--color-text-muted)">Ticket reference</dt>
          <dd className="mt-1 break-all">
            {scanResult.ticketId ?? 'Not returned'}
          </dd>
        </div>
        <div>
          <dt className="text-(--color-text-muted)">Recorded by service</dt>
          <dd className="mt-1">
            <time dateTime={scanResult.scannedAt}>
              {formatOrderDateTime(scanResult.scannedAt)}
            </time>
          </dd>
        </div>
      </dl>
    </Card>
  )
}

function CheckInScanner({ event, userId }) {
  const isOnline = useOnlineStatus()
  const [scanPayload, setScanPayload] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [scanError, setScanError] = useState(null)
  const [scanResult, setScanResult] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputRef = useRef(null)

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault()
    setScanError(null)
    setScanResult(null)

    if (!isOnline) {
      setScanError(
        'You are offline. Offline scanning is not enabled, so no scan has been queued or accepted.',
      )
      return
    }

    const trimmedPayload = scanPayload.trim()
    if (!trimmedPayload) {
      setFieldErrors({
        scanPayload: 'Enter or scan a ticket credential.',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const result = await submitMockScan(
        userId,
        event.eventId,
        trimmedPayload,
      )
      setScanResult(result)
      setScanPayload('')
      setFieldErrors({})
      inputRef.current?.focus()
    } catch (error) {
      setFieldErrors(error?.fieldErrors ?? {})
      setScanError(
        error?.message ?? 'Unable to submit this ticket for verification.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-labelledby="scan-ticket-heading">
        <Card>
          <h2 id="scan-ticket-heading" className="text-2xl">
            Scan ticket QR
          </h2>
          <p className="mt-2 text-sm text-(--color-text-muted)">
            Submit the ticket credential payload exactly as issued. Camera QR
            decoding and offline synchronization are not connected in this mock;
            use the ticket credential text for manual testing.
          </p>

          {!isOnline && (
            <div
              role="alert"
              className="mt-4 rounded-(--radius-md) border border-(--color-warning)/40 bg-(--color-warning)/10 px-4 py-3 text-sm text-(--color-warning)"
            >
              <p className="font-semibold">You are offline</p>
              <p className="mt-1">
                Offline scans remain unsupported and are not queued. Reconnect
                before submitting a ticket so the service can confirm the
                result.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5">
            <FormField
              id="scan-payload"
              label="Ticket QR payload"
              helperText="Paste or enter the server-issued ticket credential. Raw payloads are not displayed in results."
              error={fieldErrors.scanPayload}
              required
            >
              <Textarea
                ref={inputRef}
                rows={3}
                value={scanPayload}
                disabled={isSubmitting || !isOnline}
                error={Boolean(fieldErrors.scanPayload)}
                onChange={(changeEvent) => {
                  setScanPayload(changeEvent.target.value)
                  setFieldErrors((current) => {
                    const next = { ...current }
                    delete next.scanPayload
                    return next
                  })
                }}
              />
            </FormField>

            {scanError && (
              <p role="alert" className="mt-4 text-sm text-(--color-danger)">
                {scanError}
              </p>
            )}

            <Button
              type="submit"
              className="mt-5"
              disabled={isSubmitting || !isOnline}
            >
              {isSubmitting ? 'Checking ticket…' : 'Verify ticket'}
            </Button>
          </form>
        </Card>
      </section>

      <aside aria-label="Check-in result">
        {scanResult ? (
          <ScanResultCard scanResult={scanResult} />
        ) : (
          <Card>
            <h2 className="text-xl">Awaiting a scan</h2>
            <p className="mt-2 text-sm text-(--color-text-muted)">
              The check-in service result will appear here. This page does not
              mark tickets valid or duplicate on its own.
            </p>
          </Card>
        )}
      </aside>
    </div>
  )
}

function AssignedEventContent({ userId, eventId }) {
  const { status, event, error, reload } = useAssignedCheckInEvent({
    userId,
    eventId,
  })

  if (status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-3 text-(--color-text-muted)">
          <Spinner label="Loading assigned event" />
          <p role="status">Loading assigned event…</p>
        </div>
      </Card>
    )
  }

  if (status === 'error') {
    const isDenied = error?.status === 403
    const isNotFound = error?.status === 404

    return (
      <Card role={isDenied || isNotFound ? undefined : 'alert'}>
        <h2 className="mb-2 text-2xl">
          {isDenied
            ? 'Check-in access denied'
            : isNotFound
              ? 'Assigned event unavailable'
              : 'Unable to load check-in task'}
        </h2>
        <p className="mb-5 text-(--color-text-muted)">
          {isDenied || isNotFound
            ? error?.message
            : (error?.message ??
              'Something went wrong while loading this check-in task.')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isDenied && !isNotFound && (
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          )}
          <ButtonLink to="/app/check-in" variant="secondary">
            Back to assigned events
          </ButtonLink>
        </div>
      </Card>
    )
  }

  return (
    <>
      <Card raised className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-(--color-brand-lime)">
              Assigned check-in
            </p>
            <h2 className="text-2xl">{event.title}</h2>
          </div>
          <Badge variant={getEventStatusBadgeVariant(event.eventStatus)}>
            {getEventStatusLabel(event.eventStatus)}
          </Badge>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-(--color-border-subtle) pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-(--color-text-muted)">When</dt>
            <dd className="mt-1">
              <time dateTime={event.startsAt}>
                {formatEventDateTime(event.startsAt)}
              </time>
              <span aria-hidden="true"> – </span>
              <time dateTime={event.endsAt}>
                {formatEventDateTime(event.endsAt)}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-(--color-text-muted)">Where</dt>
            <dd className="mt-1">
              {event.venueName} · {event.venueAddress}
            </dd>
          </div>
        </dl>
      </Card>

      {event.checkInAvailable ? (
        <CheckInScanner event={event} userId={userId} />
      ) : (
        <Card role="status">
          <h2 className="mb-2 text-xl">Check-in is not open for this event</h2>
          <p className="text-(--color-text-muted)">
            The check-in service reports that this assigned event is not
            currently open for scanning. Tickets cannot be accepted here.
          </p>
        </Card>
      )}
    </>
  )
}

export function CheckInEventPage() {
  const { eventId } = useParams()
  const { user } = useWorkspace()

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        to="/app/check-in"
        className="mb-5 inline-block text-sm font-medium text-(--color-brand-lime) underline-offset-4 hover:underline"
      >
        Back to assigned events
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-(--color-brand-lime)">
          Usher check-in
        </p>
        <h1 className="text-4xl">Ticket check-in</h1>
      </header>

      <MockCheckInNotice />

      <AssignedEventContent
        key={`${user.userId}:${eventId}`}
        userId={user.userId}
        eventId={eventId}
      />
    </div>
  )
}
