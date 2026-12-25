import { API_BASE_URL } from './config.js'
import { API_ERROR_KINDS, ApiError } from './errors.js'

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])

export const API_UNAUTHORIZED_EVENT = 'm-entry:api-unauthorized'
export const API_FORBIDDEN_EVENT = 'm-entry:api-forbidden'

function getPageOrigin() {
  if (typeof globalThis !== 'undefined' && globalThis.location?.origin) {
    return globalThis.location.origin
  }
  return 'http://m-entry.local'
}

function isAbsoluteHttpUrl(value) {
  return /^https?:\/\//i.test(value)
}

function applyQueryParams(url, query) {
  if (query === undefined || query === null) {
    return
  }

  if (typeof URLSearchParams !== 'undefined' && query instanceof URLSearchParams) {
    for (const [key, value] of query) {
      url.searchParams.append(key, value)
    }
    return
  }

  if (typeof query !== 'object' || Array.isArray(query)) {
    throw new TypeError('API query must be an object or URLSearchParams')
  }

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null) {
          continue
        }
        if (typeof item === 'object') {
          throw new TypeError(
            `API query value for "${key}" must be a primitive or an array of primitives`,
          )
        }
        url.searchParams.append(key, String(item))
      }
      continue
    }

    if (typeof value === 'object') {
      throw new TypeError(
        `API query value for "${key}" must be a primitive or an array of primitives`,
      )
    }

    url.searchParams.append(key, String(value))
  }
}

function buildRequestUrl(path, query) {
  if (typeof path !== 'string') {
    throw new TypeError('API request path must be a string')
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path) || path.startsWith('//')) {
    throw new TypeError('API request path must be relative to VITE_API_BASE_URL')
  }

  const baseUrl = new URL(API_BASE_URL, getPageOrigin())
  const baseHref = baseUrl.href.endsWith('/') ? baseUrl.href : `${baseUrl.href}/`
  const relativePath = path.replace(/^\/+/, '')
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(relativePath) || relativePath.startsWith('//')) {
    throw new TypeError('API request path must be relative to VITE_API_BASE_URL')
  }
  const url = new URL(relativePath || '.', baseHref)

  applyQueryParams(url, query)

  return isAbsoluteHttpUrl(API_BASE_URL)
    ? url.href
    : `${url.pathname}${url.search}`
}

function isNativeBody(body) {
  return (
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    (typeof ArrayBuffer !== 'undefined' &&
      (body instanceof ArrayBuffer || ArrayBuffer.isView(body)))
  )
}

function isJsonSerializableBody(body) {
  if (Array.isArray(body)) {
    return true
  }
  if (typeof body === 'number' || typeof body === 'boolean') {
    return true
  }
  if (typeof body !== 'object' || body === null) {
    return false
  }

  const prototype = Object.getPrototypeOf(body)
  return prototype === Object.prototype || prototype === null
}

function prepareRequest(body, headersInput) {
  const headers = new Headers(headersInput)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  if (body === undefined || body === null) {
    return { headers, body: undefined }
  }

  if (isNativeBody(body)) {
    return { headers, body }
  }

  if (isJsonSerializableBody(body)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    return { headers, body: JSON.stringify(body) }
  }

  return { headers, body }
}

function normalizeTimeout(timeout) {
  if (timeout === undefined || timeout === null) {
    return undefined
  }
  if (typeof timeout !== 'number' || !Number.isFinite(timeout) || timeout <= 0) {
    throw new TypeError('API request timeout must be a positive number of milliseconds')
  }
  return timeout
}

function createAbortControl(signal, timeout) {
  const controller = new AbortController()
  const state = {
    timedOut: false,
    callerAborted: Boolean(signal?.aborted),
  }

  const onCallerAbort = () => {
    state.callerAborted = true
    controller.abort(signal.reason)
  }

  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason)
    } else {
      signal.addEventListener('abort', onCallerAbort, { once: true })
    }
  }

  let timeoutId
  if (timeout !== undefined && !signal?.aborted) {
    timeoutId = setTimeout(() => {
      state.timedOut = true
      const reason = new Error(`API request timed out after ${timeout} ms`)
      reason.name = 'TimeoutError'
      controller.abort(reason)
    }, timeout)
  }

  return {
    signal: controller.signal,
    state,
    cleanup() {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId)
      }
      if (signal) {
        signal.removeEventListener('abort', onCallerAbort)
      }
    },
  }
}

function isJsonContentType(contentType) {
  return typeof contentType === 'string' && contentType.toLowerCase().includes('json')
}

async function readResponseBody(response) {
  if (response.status === 204 || response.status === 205) {
    return { data: null, parseError: null }
  }

  const text = await response.text()
  if (!text) {
    return { data: null, parseError: null }
  }

  if (!isJsonContentType(response.headers.get('content-type') ?? '')) {
    return { data: text, parseError: null }
  }

  try {
    return { data: JSON.parse(text), parseError: null }
  } catch (error) {
    return { data: text, parseError: error }
  }
}

function getHttpErrorMessage(data, status, statusText) {
  if (typeof data === 'string' && data.trim()) {
    return data.trim()
  }

  if (data && typeof data === 'object') {
    for (const key of ['detail', 'message', 'error']) {
      const value = data[key]
      if (typeof value === 'string' && value.trim()) {
        return value.trim()
      }
    }
  }

  const label = statusText ? `${status} ${statusText}` : String(status)
  return `API request failed with status ${label}`
}

export async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    query,
    headers: headersInput,
    signal,
    timeout,
  } = options ?? {}

  const normalizedMethod = typeof method === 'string' ? method.toUpperCase() : ''
  if (!ALLOWED_METHODS.has(normalizedMethod)) {
    throw new TypeError(
      `Unsupported API method "${String(method)}". Use GET, POST, PUT, PATCH, or DELETE.`,
    )
  }
  if (normalizedMethod === 'GET' && body !== undefined && body !== null) {
    throw new TypeError('GET requests cannot include a body')
  }

  const url = buildRequestUrl(path, query)
  const prepared = prepareRequest(body, headersInput)
  const timeoutMs = normalizeTimeout(timeout)
  const abort = createAbortControl(signal, timeoutMs)
  const context = { method: normalizedMethod, url }

  try {
    if (abort.state.callerAborted || signal?.aborted) {
      throw new ApiError('API request was cancelled', {
        kind: API_ERROR_KINDS.ABORTED,
        ...context,
        cause: signal?.reason,
      })
    }

    const response = await fetch(url, {
      method: normalizedMethod,
      headers: prepared.headers,
      body: prepared.body,
      signal: abort.signal,
    })
    const { data, parseError } = await readResponseBody(response)

    if (!response.ok) {
      if (typeof window !== 'undefined') {
        if (response.status === 401) {
          window.dispatchEvent(new CustomEvent(API_UNAUTHORIZED_EVENT))
        } else if (response.status === 403) {
          window.dispatchEvent(new CustomEvent(API_FORBIDDEN_EVENT))
        }
      }
      throw new ApiError(getHttpErrorMessage(data, response.status, response.statusText), {
        kind: API_ERROR_KINDS.HTTP,
        status: response.status,
        statusText: response.statusText,
        data,
        ...context,
      })
    }

    if (parseError) {
      throw new ApiError(
        `API response from ${normalizedMethod} ${url} could not be parsed as JSON`,
        {
          kind: API_ERROR_KINDS.PARSE,
          status: response.status,
          statusText: response.statusText,
          data,
          ...context,
          cause: parseError,
        },
      )
    }

    return data
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }

    if (abort.state.timedOut) {
      throw new ApiError(`API request timed out after ${timeoutMs} ms`, {
        kind: API_ERROR_KINDS.TIMEOUT,
        ...context,
        cause: error,
      })
    }

    if (abort.state.callerAborted || signal?.aborted) {
      throw new ApiError('API request was cancelled', {
        kind: API_ERROR_KINDS.ABORTED,
        ...context,
        cause: error,
      })
    }

    throw new ApiError(`API network request failed for ${normalizedMethod} ${url}`, {
      kind: API_ERROR_KINDS.NETWORK,
      ...context,
      cause: error,
    })
  } finally {
    abort.cleanup()
  }
}

export function get(path, options = {}) {
  return request(path, { ...options, method: 'GET' })
}

export function post(path, body, options = {}) {
  return request(path, { ...options, method: 'POST', body })
}

export function put(path, body, options = {}) {
  return request(path, { ...options, method: 'PUT', body })
}

export function patch(path, body, options = {}) {
  return request(path, { ...options, method: 'PATCH', body })
}

export function deleteRequest(path, options = {}) {
  return request(path, { ...options, method: 'DELETE' })
}

export const apiClient = Object.freeze({
  request,
  get,
  post,
  put,
  patch,
  delete: deleteRequest,
})

export default apiClient
