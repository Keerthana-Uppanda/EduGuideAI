/**
 * AuthContext - global authentication state.
 * Provides: { user, role, loading, isAuthenticated, login, logout, register, refresh, sessionExpired }
 * The session is verified with /api/auth/me/ on every page load; an expired session
 * (401 from any API call) signs the user out and shows a message on the login page.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as authApi from '../api/auth'
import { setSessionExpiredHandler } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionExpired, setSessionExpired] = useState(false)

  useEffect(() => {
    authApi.fetchMe().then((r) => setUser(r.data)).catch(() => setUser(null)).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    setSessionExpiredHandler(() => { setUser((u) => { if (u) setSessionExpired(true); return null }) })
    return () => setSessionExpiredHandler(null)
  }, [])

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials)
    setSessionExpired(false)
    setUser(res.data.user)
    return res.data
  }, [])

  const register = useCallback(async (data) => {
    const res = await authApi.register(data)
    setSessionExpired(false)
    setUser(res.data.user)
    return res.data
  }, [])

  const logout = useCallback(async () => {
    try { await authApi.logout() } finally { setUser(null) }
  }, [])

  const refresh = useCallback(async () => {
    const r = await authApi.fetchMe()
    setUser(r.data)
    return r.data
  }, [])

  const value = { user, role: user?.role || '', loading, isAuthenticated: !!user, login, logout, register, refresh, sessionExpired }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}

export const homeFor = (role) => (role === 'admin' ? '/admin' : role === 'parent' ? '/parent' : '/dashboard')
