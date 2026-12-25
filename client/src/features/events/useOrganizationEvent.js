import { useEffect, useState } from 'react'
import { getOrganizationEvent } from './mockEvents.js'

const INITIAL_STATE = {
  status: 'loading',
  event: null,
  error: null,
}

export function useOrganizationEvent({
  userId,
  organizationId,
  eventId,
  delayMs,
}) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    getOrganizationEvent(userId, organizationId, eventId, options)
      .then((event) => {
        if (!cancelled) {
          setState({ status: 'ready', event, error: null })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', event: null, error })
        }
      })

    return () => {
      cancelled = true
    }
  }, [userId, organizationId, eventId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  function replaceEvent(nextEvent) {
    setState({ status: 'ready', event: nextEvent, error: null })
  }

  return { ...state, reload, replaceEvent }
}
