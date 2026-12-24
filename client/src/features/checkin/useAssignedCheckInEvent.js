import { useEffect, useState } from 'react'
import { getAssignedCheckInEvent } from './mockCheckin.js'

const INITIAL_STATE = {
  status: 'loading',
  event: null,
  error: null,
}

export function useAssignedCheckInEvent({ userId, eventId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    getAssignedCheckInEvent(userId, eventId, options)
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
  }, [userId, eventId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
