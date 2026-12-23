import { API_ERROR_KINDS, ApiError } from './errors.js'

export const DEFAULT_API_BASE_URL = '/api'

function createConfigError(message, rawValue, cause) {
  const valueDescription =
    rawValue === undefined || rawValue === null ? 'value' : `"${String(rawValue)}"`

  return new ApiError(`Invalid VITE_API_BASE_URL ${valueDescription}: ${message}`, {
    kind: API_ERROR_KINDS.CONFIG,
    cause,
  })
}

function stripTrailingSlashes(value) {
  return value === '/' ? '/' : value.replace(/\/+$/, '')
}

export function normalizeApiBaseUrl(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return DEFAULT_API_BASE_URL
  }
  if (typeof rawValue !== 'string') {
    throw createConfigError('value must be a string', rawValue)
  }

  const candidate = rawValue.trim()
  if (!candidate) {
    return DEFAULT_API_BASE_URL
  }
  if (candidate.includes('?') || candidate.includes('#')) {
    throw createConfigError('query strings and fragments are not supported', rawValue)
  }

  if (candidate.startsWith('/')) {
    if (candidate.startsWith('//')) {
      throw createConfigError('relative paths must start with a single "/"', rawValue)
    }

    try {
      new URL(candidate, 'http://m-entry.local')
    } catch (cause) {
      throw createConfigError('expected a path or an http(s) URL', rawValue, cause)
    }

    return stripTrailingSlashes(candidate)
  }

  let parsed
  try {
    parsed = new URL(candidate)
  } catch (cause) {
    throw createConfigError(
      'expected a path starting with "/" or an http(s) URL',
      rawValue,
      cause,
    )
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw createConfigError('only http and https URLs are supported', rawValue)
  }
  if (!parsed.hostname) {
    throw createConfigError('URL must include a hostname', rawValue)
  }

  return stripTrailingSlashes(candidate)
}

const env = import.meta.env ?? {}

export const API_BASE_URL = normalizeApiBaseUrl(env.VITE_API_BASE_URL)
