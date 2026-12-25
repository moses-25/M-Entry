import { useEffect, useState } from 'react'
import { getMyTicket } from './mockTickets.js'

const INITIAL_STATE = {
  status: 'loading',
  ticket: null,
  error: null,
}

export function useMyTicket({ userId, ticketId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    getMyTicket(userId, ticketId, options)
      .then((ticket) => {
        if (!cancelled) {
          setState({ status: 'ready', ticket, error: null })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', ticket: null, error })
        }
      })

    return () => {
      cancelled = true
    }
  }, [userId, ticketId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
