import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, homeFor, useAuth } from './context/AuthContext'
import { LanguageProvider } from './i18n'
import { ToastProvider } from './components/ui'
import Spinner from './components/Spinner'
import AppLayout from './components/AppLayout'

import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const named = (key) => lazy(() => import('./pages/CatalogPages').then((m) => ({ default: m[key] })))
const ProgramsPage = named('ProgramsPage')
const ScholarshipsPage = named('ScholarshipsPage')
const CareersPage = named('CareersPage')
const ResourcesPage = named('ResourcesPage')

const PlannerPage = lazy(() => import('./pages/PlannerPage'))
const ResumePage = lazy(() => import('./pages/ResumePage'))
const SavedPage = lazy(() => import('./pages/SavedPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SharingPage = lazy(() => import('./pages/SharingPage'))
const ParentPage = lazy(() => import('./pages/ParentPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const KnowledgeBasePage = lazy(() => import('./pages/KnowledgeBasePage'))
const StatusPage = lazy(() => import('./pages/StatusPage'))

/** Requires sign-in; optional `roles` restricts the area (server enforces the same rules). */
function Guard({ roles, children }) {
  const { isAuthenticated, loading, role } = useAuth()
  if (loading) return <Spinner fullPage />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(role)) return <Navigate to={homeFor(role)} replace />
  return children
}

function PublicOnly({ children }) {
  const { isAuthenticated, loading, role } = useAuth()
  if (loading) return <Spinner fullPage />
  return isAuthenticated ? <Navigate to={homeFor(role)} replace /> : children
}

function Shell() {
  const { user } = useAuth()
  return (
    <LanguageProvider key={user?.id || 'anon'} initial={user?.language}>
      <ToastProvider>
        <Suspense fallback={<Spinner fullPage />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
          <Route path="/status" element={<Guard roles={['admin']}><AppLayout /></Guard>}>
            <Route index element={<StatusPage />} />
          </Route>
          <Route element={<Guard><AppLayout /></Guard>}>
            <Route path="/assistant" element={<ChatPage />} />
            <Route path="/chat" element={<Navigate to="/assistant" replace />} />
            <Route path="/programs" element={<ProgramsPage />} />
            <Route path="/scholarships" element={<ScholarshipsPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/sources" element={<KnowledgeBasePage />} />
            <Route path="/knowledge" element={<Navigate to="/sources" replace />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route element={<Guard roles={['student']}><AppLayout /></Guard>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/resume" element={<ResumePage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="/sharing" element={<SharingPage />} />
          </Route>
          <Route element={<Guard roles={['parent']}><AppLayout /></Guard>}>
            <Route path="/parent" element={<ParentPage />} />
          </Route>
          <Route element={<Guard roles={['admin']}><AppLayout /></Guard>}>
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </ToastProvider>
    </LanguageProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  )
}
