/**
 * Axios client for Django session authentication.
 * - withCredentials sends the session cookie; the CSRF token is copied from the csrftoken cookie.
 * - In development Vite proxies /api/* to Django (see vite.config.js), so baseURL stays empty.
 * - A 401/403 "not authenticated" response triggers the registered session-expired handler.
 */
import axios from 'axios'

const apiClient = axios.create({
  baseURL: '',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  withCredentials: true,
})

function getCsrfToken() {
  const match = document.cookie.match(/csrftoken=([^;]+)/)
  return match ? match[1] : ''
}

apiClient.interceptors.request.use((config) => {
  const method = config.method?.toUpperCase() || 'GET'
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    config.headers['X-CSRFToken'] = getCsrfToken()
  }
  // Let the browser set the multipart boundary for file uploads
  if (config.data instanceof FormData) delete config.headers['Content-Type']
  return config
})

let onSessionExpired = null
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn }

apiClient.interceptors.response.use(
  (r) => r,
  (error) => {
    const res = error.response
    if (res && (res.status === 401 || (res.status === 403 && res.data?.code === 'not_authenticated'))) {
      const url = error.config?.url || ''
      if (!url.includes('/auth/login') && !url.includes('/auth/me') && onSessionExpired) onSessionExpired()
    }
    return Promise.reject(error)
  },
)

/** Turn any axios error into one readable sentence. */
export function errMsg(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return error?.code === 'ECONNABORTED'
      ? 'The request took too long. Please try again.'
      : 'Cannot reach the server. Make sure the backend is running (see docs/SETUP.md).'
  }
  const d = error.response.data
  if (typeof d === 'string') return d.length < 200 ? d : fallback
  if (d?.detail) return d.detail
  if (d && typeof d === 'object') {
    const first = Object.entries(d)[0]
    if (first) {
      const [k, v] = first
      const msg = Array.isArray(v) ? v[0] : typeof v === 'string' ? v : null
      if (msg) return k === 'non_field_errors' ? msg : `${k.replace(/_/g, ' ')}: ${msg}`
    }
  }
  return fallback
}

/** Field-level errors as {field: message} for forms. */
export function fieldErrors(error) {
  const d = error?.response?.data
  if (!d || typeof d !== 'object' || d.detail) return {}
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? v[0] : String(v)]))
}

export default apiClient
