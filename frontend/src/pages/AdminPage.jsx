import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, BookOpen, Bot, Briefcase, GraduationCap, Library, Users, Award, Zap } from 'lucide-react'
import * as api from '../api/admin'
import { errMsg } from '../api/client'
import { useAuth } from '../context/AuthContext'
import useFetch from '../hooks/useFetch'
import SourcesManager from '../components/SourcesManager'
import { Alert, Badge, Button, Card, DataState, PageHeader, SearchBar, SelectField, Stat, Table, Tabs, fmtDate, useToast } from '../components/ui'
import useDebounce from '../hooks/useDebounce'

function Overview() {
  const toast = useToast()
  const stats = useFetch(api.adminStats)
  const errs = useFetch(api.adminErrors)
  const ev = useFetch(api.adminEvaluation)
  const ai = useFetch(() => api.adminAiHealth(false))
  const [live, setLive] = useState(null)
  const [testing, setTesting] = useState(false)
  const runLive = async () => { setTesting(true); try { setLive((await api.adminAiHealth(true)).data.live_check) } catch (e) { toast.push(errMsg(e), 'error') } finally { setTesting(false) } }
  const s = stats.data
  return (
    <div className="mt-5 space-y-6">
      <DataState loading={stats.loading} error={stats.error} onRetry={stats.reload}>
        {s && <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Users} label="Users" value={s.users.total} hint={`${s.users.students} students · ${s.users.parents} parents · ${s.users.new_this_week} new this week`} />
            <Stat icon={BookOpen} label="Sources" value={s.sources.total} hint={`${s.sources.verified} verified · ${s.sources.failed} failed`} />
            <Stat icon={Library} label="Catalogue records" value={s.catalogue.programs + s.catalogue.scholarships + s.catalogue.careers + s.catalogue.resources} hint={`${s.catalogue.unverified} unverified`} />
            <Stat icon={Activity} label="Assistant answers" value={ev.data?.assistant_answers ?? '-'} hint={ev.data?.grounded_rate != null ? `${ev.data.grounded_rate}% used a source` : 'no answers yet'} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-semibold">AI service health</h2>
              <DataState loading={ai.loading} error={ai.error} onRetry={ai.reload}>{ai.data && <ul className="space-y-1.5 text-sm">
                <li>Gemini key: {ai.data.configured ? <Badge tone="success">configured</Badge> : <Badge tone="warning">not configured</Badge>}</li>
                <li>Model: <code>{ai.data.model}</code> · Embeddings: <code>{ai.data.embedding_model}</code></li>
                <li>Passages: {ai.data.retrieval.chunk_count} ({ai.data.retrieval.embedded_chunks} with embeddings)</li></ul>}</DataState>
              <Button className="mt-3" size="sm" variant="secondary" icon={Zap} loading={testing} disabled={!ai.data?.configured} onClick={runLive}>Run live check</Button>
              {live && (live.ok ? <Alert type="success" className="mt-3">Gemini responded successfully.</Alert> : <Alert type="error" className="mt-3" title={live.code}>{live.message}</Alert>)}
            </Card>
            <Card>
              <h2 className="mb-3 font-semibold">Errors in the last 24 hours</h2>
              <DataState loading={errs.loading} error={errs.error} onRetry={errs.reload}>{errs.data && (Object.keys(errs.data.last_24h).length === 0 ? <p className="text-sm text-primary-600">No errors recorded.</p>
                : <ul className="mb-3 flex flex-wrap gap-2">{Object.entries(errs.data.last_24h).map(([k, v]) => <Badge key={k} tone="danger">{k}: {v}</Badge>)}</ul>)}
                {errs.data?.recent?.length > 0 && <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-primary-600">{errs.data.recent.slice(0, 8).map((e) => <li key={e.id}>{fmtDate(e.created_at)} · {e.kind} · {e.message}</li>)}</ul>}</DataState>
            </Card>
          </div>
          {ev.data && <Alert type="info" title="Evaluation">{ev.data.grounded_rate != null ? `${ev.data.grounded_rate}% of ${ev.data.assistant_answers} answers retrieved at least one source passage. ` : 'No assistant answers yet. '}{ev.data.note}</Alert>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[['/programs', GraduationCap, 'Manage programs'], ['/scholarships', Award, 'Manage scholarships'], ['/careers', Briefcase, 'Manage careers'], ['/resources', Library, 'Manage resources']].map(([to, Icon, l]) => (
              <Link key={to} to={to} className="card card-hover flex items-center gap-3 text-sm font-medium"><Icon className="h-5 w-5 text-accent-600" aria-hidden />{l}</Link>))}
          </div>
        </>}
      </DataState>
    </div>
  )
}

function UsersTab() {
  const toast = useToast()
  const { user: me } = useAuth()
  const [q, setQ] = useState('')
  const dq = useDebounce(q)
  const { data, loading, error, reload } = useFetch(() => api.adminUsers(dq), [dq])
  const update = async (u, changes) => { try { await api.adminUpdateUser(u.id, changes); toast.push('User updated'); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  const cols = [
    { key: 'username', label: 'User', render: (u) => <div><p className="font-medium">{u.username}</p><p className="text-xs text-primary-500">{u.email}</p></div> },
    { key: 'role', label: 'Role', render: (u) => u.id === me.id ? <Badge tone="accent">admin (you)</Badge> : (
      <select aria-label={`Role for ${u.username}`} className="input !min-h-[36px] w-36 !py-1" value={u.role} onChange={(e) => update(u, { role: e.target.value })}><option value="student">Student</option><option value="parent">Parent</option><option value="admin">Administrator</option></select>) },
    { key: 'date_joined', label: 'Joined', render: (u) => fmtDate(u.date_joined) },
    { key: 'is_active', label: 'Status', render: (u) => u.id === me.id ? <Badge tone="success">active</Badge> : (
      <Button size="sm" variant={u.is_active ? 'secondary' : 'primary'} onClick={() => update(u, { is_active: !u.is_active })}>{u.is_active ? 'Deactivate' : 'Reactivate'}</Button>) },
  ]
  return (
    <div className="mt-5"><SearchBar className="mb-4 max-w-sm" value={q} onChange={setQ} placeholder="Search users…" />
      <DataState loading={loading} error={error} onRetry={reload}><Table caption="Users" columns={cols} rows={data || []} empty="No users found." /></DataState></div>
  )
}

export default function AdminPage() {
  const [tab, setTab] = useState('overview')
  return (
    <>
      <PageHeader title="Administration" subtitle="Users, sources, verification and system health." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'sources', label: 'Sources' }, { value: 'users', label: 'Users' }]} />
      {tab === 'overview' && <Overview />}
      {tab === 'sources' && <div className="mt-5"><SourcesManager isAdmin /></div>}
      {tab === 'users' && <UsersTab />}
    </>
  )
}
