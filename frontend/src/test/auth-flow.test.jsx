import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/auth', () => ({ fetchMe: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() }))
import * as authApi from '../api/auth'
import { AuthProvider } from '../context/AuthContext'
import { LanguageProvider } from '../i18n'
import { ToastProvider } from '../components/ui'
import LoginPage from '../pages/LoginPage'
import RegisterPage from '../pages/RegisterPage'

const wrap = (ui, path = '/login') => render(
  <MemoryRouter initialEntries={[path]}><LanguageProvider><ToastProvider><AuthProvider>
    <Routes><Route path="/login" element={ui} /><Route path="/register" element={ui} /><Route path="/dashboard" element={<p>STUDENT HOME</p>} /><Route path="/profile" element={<p>PROFILE</p>} /><Route path="/parent" element={<p>PARENT HOME</p>} /></Routes>
  </AuthProvider></ToastProvider></LanguageProvider></MemoryRouter>,
)

beforeEach(() => { vi.clearAllMocks(); authApi.fetchMe.mockRejectedValue({ response: { status: 403 } }) })

describe('LoginPage', () => {
  it('validates empty fields without calling the API', async () => {
    wrap(<LoginPage />)
    await userEvent.click(await screen.findByRole('button', { name: /sign in/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your username and password/i)
    expect(authApi.login).not.toHaveBeenCalled()
  })
  it('shows the server error for bad credentials', async () => {
    authApi.login.mockRejectedValue({ response: { status: 401, data: { detail: 'Invalid username or password.' } } })
    wrap(<LoginPage />)
    await userEvent.type(await screen.findByLabelText(/username/i), 'kee')
    await userEvent.type(screen.getByLabelText(/password/i), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText('Invalid username or password.')).toBeInTheDocument()
  })
  it('routes a student to the dashboard after login', async () => {
    authApi.login.mockResolvedValue({ data: { user: { id: 1, role: 'student', username: 'kee' } } })
    wrap(<LoginPage />)
    await userEvent.type(await screen.findByLabelText(/username/i), 'kee')
    await userEvent.type(screen.getByLabelText(/password/i), 'Str0ng!Pass#1')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText('STUDENT HOME')).toBeInTheDocument()
    expect(authApi.login).toHaveBeenCalledWith({ username: 'kee', password: 'Str0ng!Pass#1' })
  })
})

describe('RegisterPage', () => {
  it('validates fields locally', async () => {
    wrap(<RegisterPage />, '/register')
    await userEvent.click(await screen.findByRole('button', { name: /create account/i }))
    expect(screen.getByText('Choose a username.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(authApi.register).not.toHaveBeenCalled()
  })
  it('offers only student and parent roles and sends the chosen one', async () => {
    authApi.register.mockResolvedValue({ data: { user: { id: 2, role: 'parent' } } })
    wrap(<RegisterPage />, '/register')
    expect(screen.queryByLabelText(/admin/i)).toBeNull()
    await userEvent.click(await screen.findByLabelText(/parent/i))
    await userEvent.type(screen.getByLabelText(/^username/i), 'mom')
    await userEvent.type(screen.getByLabelText(/^email/i), 'mom@example.com')
    await userEvent.type(screen.getByLabelText(/^password/i), 'Str0ng!Pass#1')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => expect(authApi.register).toHaveBeenCalled())
    expect(authApi.register.mock.calls[0][0].role).toBe('parent')
  })
  it('shows server-side field errors', async () => {
    authApi.register.mockRejectedValue({ response: { status: 400, data: { email: ['An account with this email already exists.'] } } })
    wrap(<RegisterPage />, '/register')
    await userEvent.type(await screen.findByLabelText(/^username/i), 'x1')
    await userEvent.type(screen.getByLabelText(/^email/i), 'a@b.co')
    await userEvent.type(screen.getByLabelText(/^password/i), 'Str0ng!Pass#1')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
  })
})
