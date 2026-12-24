import { useEffect, useState } from 'react'
import { checkBackendIntegration } from './backendIntegration.js'

const LOADING_STATE = {
  status: 'loading',
  result: null,
}

export function useBackendIntegrationStatus() {
  const [state, setState] = useState(LOADING_STATE)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    checkBackendIntegration({ signal: controller.signal }).then((result) => {
      if (active) {
        setState({ status: 'ready', result })
      }
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadToken])

  function reload() {
    setState(LOADING_STATE)
    setReloadToken((token) => token + 1)
  }

  return { ...state, reload }
}
