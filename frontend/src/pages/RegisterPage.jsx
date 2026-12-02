import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, Users } from 'lucide-react'
import { useAuth, homeFor } from '../context/AuthContext'
import { errMsg, fieldErrors } from '../api/client'
import { Alert, Button, TextField, cx } from '../components/ui'
import { Logo } from '../components/AppLayout'
import { useT } from '../i18n'

export default function RegisterPage() {
  const { register } = useAuth()
  const { t } = useT()
  const nav = useNavigate()
  const [form, setForm] = useState({ role: 'student', first_name: '', last_name: '', username: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setErrors({})
    const local = {}
    if (!form.username.trim()) local.username = 'Choose a username.'
    if (!/^\S+@\S+\.\S+$/.test(form.email)) local.email = 'Enter a valid email address.'
    if (form.password.length < 8) local.password = 'Use at least 8 characters.'
    if (Object.keys(local).length) { setErrors(local); return }
    setBusy(true)
    try {
      const data = await register({ ...form, username: form.username.trim() })
      nav(data.user.role === 'student' ? '/profile?welcome=1' : homeFor(data.user.role), { replace: true })
    } catch (err) {
      const fe = fieldErrors(err)
      setErrors(fe)
      if (!Object.keys(fe).length) setError(errMsg(err))
    } finally { setBusy(false) }
  }

  const roles = [['student', 'Student', GraduationCap, 'Explore programs, plan and track progress'], ['parent', 'Parent / Guardian', Users, 'Follow along with what your child shares']]

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Home"><Logo /></Link>
        <form onSubmit={submit} className="card space-y-4" noValidate>
          <h1 className="text-2xl font-bold">{t('register.title')}</h1>
          {error && <Alert type="error">{error}</Alert>}
          <fieldset>
            <legend className="label">I am a…</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {roles.map(([v, label, Icon, hint]) => (
                <label key={v} className={cx('flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-accent-500', form.role === v ? 'border-accent-600 bg-accent-50' : 'border-primary-200 hover:bg-primary-50')}>
                  <input type="radio" name="role" value={v} checked={form.role === v} onChange={set('role')} className="sr-only" />
                  <Icon className="mt-0.5 h-5 w-5 text-primary-700" aria-hidden />
                  <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-primary-500">{hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" value={form.first_name} onChange={set('first_name')} autoComplete="given-name" error={errors.first_name} />
            <TextField label="Last name" value={form.last_name} onChange={set('last_name')} autoComplete="family-name" error={errors.last_name} />
          </div>
          <TextField label="Username" value={form.username} onChange={set('username')} autoComplete="username" required error={errors.username} />
          <TextField label="Email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required error={errors.email} />
          <TextField label="Password" type="password" value={form.password} onChange={set('password')} autoComplete="new-password" required error={errors.password} help="At least 8 characters; avoid common passwords." />
          <Button type="submit" loading={busy} className="w-full">Create account</Button>
          <p className="text-center text-sm text-primary-600">Already registered? <Link className="link" to="/login">{t('common.signin')}</Link></p>
        </form>
      </div>
    </div>
  )
}
