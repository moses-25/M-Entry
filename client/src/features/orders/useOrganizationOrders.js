import { useEffect, useState } from 'react'
import { getOrganizationOrdersOverview } from './mockOrders.js'

const INITIAL_STATE = {
  status: 'loading',
  orders: [],
  tickets: [],
  error: null,
}

export function useOrganizationOrders({ userId, organizationId, delayMs }) {
  const [state, setState] = useState(INITIAL_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    const options = delayMs === undefined ? undefined : { delayMs }

    getOrganizationOrdersOverview(userId, organizationId, options)
      .then((overview) => {
        if (!cancelled) {
          setState({
            status: 'ready',
            orders: overview.orders,
            tickets: overview.tickets,
            error: null,
          })
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            status: 'error',
            orders: [],
            tickets: [],
            error,
          })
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
