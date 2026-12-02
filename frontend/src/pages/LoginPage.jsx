import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth, homeFor } from '../context/AuthContext'
import { errMsg } from '../api/client'
import { Alert, Button, TextField } from '../components/ui'
import { Logo } from '../components/AppLayout'
import { useT } from '../i18n'

export default function LoginPage() {
  const { login, sessionExpired } = useAuth()
  const { t } = useT()
  const nav = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.username.trim() || !form.password) { setError('Enter your username and password.'); return }
    setBusy(true)
    try {
      const data = await login({ username: form.username.trim(), password: form.password })
      nav(homeFor(data.user.role), { replace: true })
    } catch (err) {
      setError(errMsg(err))
    } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Home"><Logo /></Link>
        <form onSubmit={submit} className="card space-y-4" noValidate>
          <h1 className="text-2xl font-bold">{t('login.title')}</h1>
          {sessionExpired && <Alert type="warning">Your session expired. Please sign in again.</Alert>}
          {error && <Alert type="error">{error}</Alert>}
          <TextField label={t('login.username')} value={form.username} onChange={set('username')} autoComplete="username" required autoFocus />
          <TextField label={t('login.password')} type="password" value={form.password} onChange={set('password')} autoComplete="current-password" required />
          <Button type="submit" loading={busy} className="w-full">{t('common.signin')}</Button>
          <p className="text-center text-sm text-primary-600">New here? <Link className="link" to="/register">Create an account</Link></p>
        </form>
      </div>
    </div>
  )
}
