import { demoApiRequest } from '../lib/demoApi.js'

const apiBaseUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || ''
const authTokenKey = 'gameedu.access-token'

export class ApiRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

export function getApiBaseUrl() {
  return apiBaseUrl
}

export function isPreviewMode() {
  return !apiBaseUrl
}

export function getAuthToken() {
  return window.localStorage.getItem(authTokenKey)
}

export async function apiRequest(url, options = {}) {
  if (isPreviewMode()) {
    return demoApiRequest(url, options)
  }

  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const token = getAuthToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(new URL(url, `${apiBaseUrl}/`), {
    ...options,
    headers,
  })
  const responseText = await response.text()
  let payload = null

  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      throw new ApiRequestError(
        `API mengirim respons yang tidak valid (HTTP ${response.status}).`,
        response.status,
      )
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      window.localStorage.removeItem(authTokenKey)
    }
    throw new ApiRequestError(
      payload?.pesan || payload?.message || `Permintaan API gagal (HTTP ${response.status}).`,
      response.status,
    )
  }

  const data = payload && Object.prototype.hasOwnProperty.call(payload, 'data')
    ? payload.data
    : payload

  if (
    url === '/api/auth/login'
    || url === '/api/auth/register'
    || url === '/api/auth/pairing/redeem'
    || url === '/api/mobile/masuk'
    || url === '/api/mobile/daftar'
  ) {
    const accessToken = data?.accessToken || data?.access_token || data?.token
    if (typeof accessToken === 'string' && accessToken) {
      window.localStorage.setItem(authTokenKey, accessToken)
    }
  }

  if (url === '/api/auth/logout') {
    window.localStorage.removeItem(authTokenKey)
  }

  return data
}
