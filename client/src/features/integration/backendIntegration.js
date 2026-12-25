import { ApiError, apiClient } from '../../api/index.js'

const DEFAULT_TIMEOUT_MS = 5000

export class BackendIntegrationError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'BackendIntegrationError'
    this.code = options.code ?? 'backend_contract_error'
    this.path = options.path ?? null
  }
}

function requestOptions(options = {}) {
  return {
    signal: options.signal,
    timeout: options.timeout ?? DEFAULT_TIMEOUT_MS,
  }
}

function isRecord(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

function isHealthyPayload(data) {
  return isRecord(data) && data.status === 'healthy'
}

function isReadyPayload(data) {
  return (
    isRecord(data) && data.status === 'ready' && data.database === 'ok'
  )
}

function isNotReadyPayload(data) {
  return (
    isRecord(data) &&
    data.status === 'not_ready' &&
    data.database === 'unavailable'
  )
}

function contractError(path) {
  return new BackendIntegrationError(
    `Unexpected response from GET ${path}; the backend contract did not match.`,
    { path },
  )
}

function toUnavailable(error) {
  return {
    status: 'unavailable',
    message:
      error instanceof Error && error.message
        ? error.message
        : 'Backend status check failed.',
  }
}

export async function getBackendHealth(options = {}) {
  const data = await apiClient.get('/health', requestOptions(options))
  if (!isHealthyPayload(data)) {
    throw contractError('/health')
  }
  return {
    status: 'healthy',
    message: 'API process is responding.',
  }
}

export async function getBackendReadiness(options = {}) {
  let data
  try {
    data = await apiClient.get('/ready', requestOptions(options))
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 503 &&
      isNotReadyPayload(error.data)
    ) {
      return {
        status: 'not_ready',
        message:
          'API process is responding, but database connectivity is unavailable.',
      }
    }
    throw error
  }

  if (!isReadyPayload(data)) {
    throw contractError('/ready')
  }
  return {
    status: 'ready',
    message: 'Database connectivity confirmed.',
  }
}

export async function checkBackendIntegration(options = {}) {
  const [health, readiness] = await Promise.all([
    getBackendHealth(options).catch(toUnavailable),
    getBackendReadiness(options).catch(toUnavailable),
  ])
  return { health, readiness }
}
