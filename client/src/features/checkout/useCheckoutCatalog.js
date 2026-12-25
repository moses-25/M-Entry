import { useEffect, useState } from 'react'
import { getCheckoutCatalog } from './mockCheckout.js'

const INITIAL_STATE = {
  status: 'loading',
  event: null,
  tiers: [],
  error: null,
}

export function useCheckoutCatalog({ eventId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    getCheckoutCatalog(eventId, options)
      .then((catalog) => {
        if (!cancelled) {
          setState({
            status: 'ready',
            event: catalog.event,
            tiers: catalog.tiers,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            status: 'error',
            event: null,
            tiers: [],
            error,
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [eventId, delayMs, reloadToken])

  function reload() {
    setState(INITIAL_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
