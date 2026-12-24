import { useEffect, useState } from 'react'
import { listEventTicketTiers } from './mockTicketTiers.js'

const INITIAL_STATE = {
  status: 'loading',
  tiers: [],
  error: null,
}

export function useEventTicketTiers({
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

    listEventTicketTiers(userId, organizationId, eventId, options)
      .then((tiers) => {
        if (!cancelled) {
          setState({ status: 'ready', tiers, error: null })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', tiers: [], error })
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

  return { ...state, reload }
}
