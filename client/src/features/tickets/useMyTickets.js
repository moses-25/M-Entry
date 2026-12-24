import { useEffect, useState } from 'react'
import { listMyTickets } from './mockTickets.js'

const INITIAL_STATE = {
  status: 'loading',
  tickets: [],
  error: null,
}

export function useMyTickets({ userId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    listMyTickets(userId, options)
      .then((tickets) => {
        if (!cancelled) {
          setState({ status: 'ready', tickets, error: null })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ status: 'error', tickets: [], error })
        }
      })

    return () => {
      cancelled = true
    }
  }, [userId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
