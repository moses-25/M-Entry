export const API_ERROR_KINDS = Object.freeze({
  HTTP: 'http',
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  ABORTED: 'aborted',
  PARSE: 'parse',
  CONFIG: 'config',
})

export class ApiError extends Error {
  constructor(message, options = {}) {
    const {
      kind = 'unknown',
      status = null,
      statusText = '',
      data = null,
      method = '',
      url = '',
      cause,
    } = options

    super(message, cause === undefined ? undefined : { cause })
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.statusText = statusText
    this.data = data
    this.method = method
    this.url = url
  }
}

export function isApiError(error) {
  return error instanceof ApiError
}
