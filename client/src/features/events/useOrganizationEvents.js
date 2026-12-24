import { useEffect, useState } from 'react'
import { listOrganizationEvents } from './mockEvents.js'

const INITIAL_STATE = {
  status: 'loading',
  events: [],
  error: null,
}

export function useOrganizationEvents({ userId, organizationId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    listOrganizationEvents(userId, organizationId, options)
      .then((events) => {
        if (!cancelled) {
          setState({ status: 'ready', events, error: null })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', events: [], error })
        }
      })

    return () => {
      cancelled = true
    }
  }, [userId, organizationId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
